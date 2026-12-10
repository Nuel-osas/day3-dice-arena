// Layer 5, the brain: an AI model reads the table and picks the next move from a strategy written
// in plain English. It only proposes. The arena contract decides what is allowed, so the harness
// checks the reply's shape and nothing else: a stake above the limit goes to chain and is refused
// there, which is the lesson.
//
// Any OpenAI-compatible chat endpoint works. The first key found wins:
//   AI_API_KEY (+ AI_BASE_URL, AI_MODEL)   any provider
//   GROQ_API_KEY                           Groq, free tier, openai/gpt-oss-120b
//   DEEPSEEK_API_KEY                       DeepSeek, deepseek-chat
//   OPENAI_API_KEY                         OpenAI, gpt-4.1-mini
// Put it in .env at the repo root (gitignored) or export it. The key is never printed.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Arena, Round } from '../src/lib/chain';
import { DIE_SIDES, MAX_TARGET, MIN_TARGET, payoutFor, sui, winChance } from '../src/lib/game';
import type { Past } from './strategies';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const PROMPTS_DIR = join(dirname(fileURLToPath(import.meta.url)), 'prompts');

if (existsSync(join(ROOT, '.env'))) process.loadEnvFile(join(ROOT, '.env'));

type Provider = { name: string; baseUrl: string; model: string; key: string };

const PROVIDERS = [
	{ env: 'GROQ_API_KEY', name: 'Groq', baseUrl: 'https://api.groq.com/openai/v1', model: 'openai/gpt-oss-120b' },
	{ env: 'DEEPSEEK_API_KEY', name: 'DeepSeek', baseUrl: 'https://api.deepseek.com/v1', model: 'deepseek-chat' },
	{ env: 'OPENAI_API_KEY', name: 'OpenAI', baseUrl: 'https://api.openai.com/v1', model: 'gpt-4.1-mini' },
];

export function provider(): Provider | null {
	const e = process.env;
	if (e.AI_API_KEY) {
		if (!e.AI_BASE_URL || !e.AI_MODEL) throw new Error('AI_API_KEY is set: also set AI_BASE_URL and AI_MODEL');
		return { name: e.AI_BASE_URL, baseUrl: e.AI_BASE_URL.replace(/\/$/, ''), model: e.AI_MODEL, key: e.AI_API_KEY };
	}
	for (const p of PROVIDERS) {
		const key = e[p.env];
		if (key) return { name: p.name, baseUrl: p.baseUrl, model: e.AI_MODEL ?? p.model, key };
	}
	return null;
}

/** Strategies written in plain English: agents/prompts/<name>.md. */
export function promptNames(): string[] {
	if (!existsSync(PROMPTS_DIR)) return [];
	return readdirSync(PROMPTS_DIR)
		.filter((f) => f.endsWith('.md'))
		.map((f) => f.slice(0, -3))
		.sort();
}

export function readPrompt(name: string): string | null {
	const file = join(PROMPTS_DIR, `${name}.md`);
	return existsSync(file) ? readFileSync(file, 'utf8').trim() : null;
}

/** What the brain sees: the arena, its own money, its own rounds, and the table's latest rolls. */
export type Table = {
	arena: Arena;
	/** SUI the agent can still stake: its budget left, or its own balance minus gas. */
	spendable: bigint;
	history: Past[];
	recent: Round[];
	me: string;
	/** Why the arena refused this agent's last move, if it did. */
	refused?: string;
};

/** The only moves there are. Anything else from the model is not a move. */
export type Move = { action: 'bet'; stake: bigint; target: number; reason: string } | { action: 'stop'; reason: string };

const RULES = `You are a player in Dice Arena, a dice game on the Sui blockchain.
Each round you stake SUI and pick a target from ${MIN_TARGET} to ${MAX_TARGET}. One ${DIE_SIDES}-sided die is rolled.
You win if the roll is ABOVE your target. A low target wins often and pays little; a high target wins rarely and pays a lot.
The arena contract enforces the rules: a stake outside its limits or above your budget is refused onchain.
Follow your owner's strategy. Reply with one JSON object and nothing else:
{"action":"bet","stake_sui":<number>,"target":<integer>,"reason":"<one short sentence>"}
or {"action":"stop","reason":"<one short sentence>"}`;

function describe(t: Table): string {
	const a = t.arena;
	const odds = [1, 2, 3, 4, 5]
		.map((n) => `target ${n}: wins ${Math.round(winChance(n) * 100)}%, pays ${sui(payoutFor(1_000_000_000n, n, a.edgeBps), 2)}x`)
		.join('; ');
	const mine = t.history.slice(-8).map((p) => `${p.won ? 'won' : 'lost'} (stake ${sui(p.stake)}, target ${p.target})`);
	const table = t.recent
		.slice(-10)
		.map((r) => `${r.player === t.me ? 'you' : r.player.slice(0, 6)} rolled ${r.roll} on target ${r.target}, ${r.won ? 'won' : 'lost'}`);
	const net = t.history.reduce((s, p) => s + p.payout - p.stake, 0n);
	return [
		`Arena: ${a.open ? 'open' : 'paused'}, stake limits ${sui(a.minStake)} to ${sui(a.maxStake)} SUI, house edge ${Number(a.edgeBps) / 100}%, bankroll ${sui(a.bankroll)} SUI.`,
		`Odds: ${odds}.`,
		`You can stake up to ${sui(t.spendable)} SUI in total from here.`,
		`Your rounds so far: ${t.history.length}, net ${sui(net)} SUI. Last ones: ${mine.join('; ') || 'none'}.`,
		`Latest rolls at the table: ${table.join('; ') || 'none yet'}.`,
		...(t.refused ? [`The arena REFUSED your last move: "${t.refused}". Nothing was spent.`] : []),
		'Your move?',
	].join('\n');
}

/**
 * Checks the reply's shape and turns it into a move. Fails closed: a reply that is not exactly a
 * bet or a stop is null, never a default bet. Limits are left to the contract on purpose.
 */
export function parseMove(text: string): Move | null {
	let j: unknown;
	try {
		j = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1));
	} catch {
		return null;
	}
	if (typeof j !== 'object' || j === null) return null;
	const o = j as Record<string, unknown>;
	const reason = typeof o.reason === 'string' ? o.reason.slice(0, 200) : '';
	if (o.action === 'stop') return { action: 'stop', reason };
	if (o.action !== 'bet') return null;
	const stake = o.stake_sui;
	const target = o.target;
	if (typeof stake !== 'number' || !Number.isFinite(stake) || stake <= 0 || stake > 1_000_000) return null;
	if (typeof target !== 'number' || !Number.isInteger(target)) return null;
	const mist = BigInt(Math.round(stake * 1e9));
	if (mist <= 0n) return null;
	return { action: 'bet', stake: mist, target, reason };
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Asks the model for one move. Returns null when the reply is not a move. A rate limit (HTTP 429,
 * common on free tiers: Groq's is 8,000 tokens a minute) waits as long as the provider asks, up to
 * five times, then gives up.
 */
export async function think(strategy: string, table: Table, onWait?: (seconds: number) => void, p = provider()): Promise<{ move: Move | null; raw: string; ms: number }> {
	if (!p) throw new Error('No AI key: set GROQ_API_KEY (free at console.groq.com), DEEPSEEK_API_KEY, OPENAI_API_KEY, or AI_API_KEY + AI_BASE_URL + AI_MODEL in .env');
	const started = Date.now();
	const body = JSON.stringify({
		model: p.model,
		messages: [
			{ role: 'system', content: `${RULES}\n\nYour owner's strategy:\n${strategy}` },
			{ role: 'user', content: describe(table) },
		],
		response_format: { type: 'json_object' },
		temperature: 0.7,
		max_tokens: 2000,
		// gpt-oss models think before they answer; a dice move needs little of it, and thinking
		// tokens count against the rate limit.
		...(p.model.includes('gpt-oss') ? { reasoning_effort: 'low' } : {}),
	});
	for (let attempt = 0; ; attempt++) {
		const r = await fetch(`${p.baseUrl}/chat/completions`, {
			method: 'POST',
			headers: { 'content-type': 'application/json', authorization: `Bearer ${p.key}` },
			body,
			signal: AbortSignal.timeout(30_000),
		});
		const j = (await r.json().catch(() => ({}))) as { choices?: { message?: { content?: string } }[]; error?: { message?: string } };
		if (r.status === 429 && attempt < 5) {
			const hinted = Number(j.error?.message?.match(/try again in ([\d.]+)s/)?.[1] ?? r.headers.get('retry-after') ?? 2);
			const wait = Math.min(30, (Number.isFinite(hinted) ? hinted : 2) + 0.5);
			onWait?.(wait);
			await sleep(wait * 1000);
			continue;
		}
		if (!r.ok) throw new Error(`${p.name} ${r.status}: ${j.error?.message ?? 'no message'}`);
		const raw = j.choices?.[0]?.message?.content ?? '';
		return { move: parseMove(raw), raw, ms: Date.now() - started };
	}
}
