// The agent harness. One command per step of the class:
//   pnpm agents new 5            five agent keys (and a house key), saved to agents/.keys.json
//   pnpm agents new 3 careful bold greedy   three AI agents, each playing a plain-English strategy
//   pnpm agents set careful-6 streaky       give an agent another strategy (same key)
//   pnpm agents fund 1           send each agent 1 SUI from your Sui CLI's active address
//   pnpm agents fund 0.4 careful bold       only these agents (names or strategy names)
//   pnpm agents house-fund 6     send the house key 6 SUI the same way
//   pnpm agents open 5           the house opens an arena with a 5 SUI bankroll
//   pnpm agents play 10          every agent plays up to 10 rounds with its strategy, all at once
//   pnpm agents play 5 careful-6 bold-7     only these agents (names or strategy names)
//   pnpm agents owner 2          the owner key (you): create it and send it 2 SUI from the CLI
//   pnpm agents budget 0.3 2 careful bold   the owner gives each agent 0.3 SUI to stake, for 2 hours
//   pnpm agents revoke careful   the owner ends that agent's budget; its next stake is refused
//   pnpm agents sweep            agents send their winnings back to the owner, keeping gas
//   pnpm agents status           the arena, each agent's balance, and the leaderboard from events
//   pnpm agents watch            every round at the arena, live, as it lands on chain
//   pnpm agents player browser 0.3   a named extra key (the e2e test wallet), funded with 0.3 SUI
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import type { Ed25519Keypair } from '@mysten/sui/keypairs/ed25519';
import { coinWithBalance, Transaction } from '@mysten/sui/transactions';
import { client, fetchRounds, leaderboard, readArena, RoundEventBcs, suiBalance, type Round } from '../src/lib/chain';
import { ARENA_ID, EXPLORER, PACKAGE_ID, ROUND_EVENT } from '../src/lib/config';
import { playTransaction, sui, toMist, type StakeSource } from '../src/lib/game';
import { watchRounds } from '../src/lib/live';
import { http1Opener } from './http1';
import { abortText } from '../src/lib/sign';
import { promptNames, provider, readPrompt, think, type Move } from './brain';
import { addressBalance, budgetsFromGrant, grantTransaction, readBudget, revokeTransaction } from './budget';
import { createAgents, loadAgents, loadHouse, loadOwner, loadPlayer, setBudget, setStrategy, type Agent } from './keys';
import { SAMPLE_ORDER, STRATEGIES, type Past } from './strategies';

type Status = { success: boolean; error: { message: string } | null };

async function run(tx: Transaction, signer: Ed25519Keypair) {
	const r = await client.signAndExecuteTransaction({ transaction: tx, signer, include: { effects: true, events: true, objectTypes: true } });
	const t = r.Transaction ?? r.FailedTransaction;
	const status = t?.effects?.status as Status | undefined;
	if (!t || !status?.success) throw new Error(status?.error?.message ?? 'no status');
	await client.waitForTransaction({ digest: t.digest });
	return t;
}

function cliSend(to: string, mist: bigint): string {
	const out = execFileSync('sui', ['client', 'send-funds', '--to', to, '--amount', mist.toString(), '--from-address-balance', '--json'], { encoding: 'utf8' });
	const j = JSON.parse(out.slice(out.indexOf('{'))) as { digest?: string; effects?: { status?: { status: string } } };
	if (j.effects?.status?.status !== 'success') throw new Error(`send-funds to ${to} failed`);
	return j.digest ?? '';
}

const short = (a: string) => `${a.slice(0, 6)}...${a.slice(-4)}`;

const isAi = (strategy: string) => !(strategy in STRATEGIES);
const describeStrategy = (s: string) => STRATEGIES[s]?.describe ?? `AI, plays agents/prompts/${s}.md`;

function checkStrategy(s: string) {
	if (s in STRATEGIES || readPrompt(s) !== null) return;
	throw new Error(`No strategy "${s}". Coded: ${Object.keys(STRATEGIES).join(', ')}. Plain English (agents/prompts): ${promptNames().join(', ')}`);
}

async function cmdNew(n: number, picks: string[]) {
	picks.forEach(checkStrategy);
	const { house, added } = createAgents(n, picks.length ? picks : SAMPLE_ORDER);
	console.log(`house       ${house.toSuiAddress()}`);
	for (const a of added) console.log(`${a.name.padEnd(14)}${a.address}  ${describeStrategy(a.strategy)}`);
	console.log('Keys saved to agents/.keys.json (gitignored).');
}

async function cmdSet(name: string, strategy: string) {
	checkStrategy(strategy);
	const a = setStrategy(name, strategy);
	console.log(`${a.name.padEnd(14)}${a.address}  now ${describeStrategy(strategy)}`);
}

async function cmdFund(amountSui: number, who: 'agents' | 'house', only: string[] = []) {
	const from = execFileSync('sui', ['client', 'active-address'], { encoding: 'utf8' }).trim();
	const env = execFileSync('sui', ['client', 'active-env'], { encoding: 'utf8' }).trim();
	if (env !== 'testnet') throw new Error(`The Sui CLI is on ${env}; this class runs on testnet`);
	const targets = who === 'house' ? [{ name: 'house', address: loadHouse()!.toSuiAddress() }] : loadAgents().filter((a) => !only.length || only.includes(a.name) || only.includes(a.strategy));
	if (!targets.length) throw new Error(`No agents match ${only.join(', ')}`);
	console.log(`Funding from ${from} on ${env}, ${amountSui} SUI each`);
	for (const t of targets) console.log(`${t.name.padEnd(14)}${short(t.address)}  ${cliSend(t.address, toMist(amountSui))}`);
}

async function cmdPlayer(name: string, amountSui: number) {
	const { keypair, created } = loadPlayer(name);
	const address = keypair.toSuiAddress();
	console.log(`${name.padEnd(14)}${address}${created ? '  (new)' : ''}`);
	if (amountSui > 0) console.log(`funded ${amountSui} SUI  ${cliSend(address, toMist(amountSui))}`);
}

const pick = (only: string[]) => {
	const agents = loadAgents().filter((a) => !only.length || only.includes(a.name) || only.includes(a.strategy));
	if (!agents.length) throw new Error(`No agents match ${only.join(', ')}`);
	return agents;
};

async function cmdOwner(amountSui: number) {
	const { keypair, created } = loadOwner();
	const address = keypair.toSuiAddress();
	console.log(`owner         ${address}${created ? '  (new)' : ''}`);
	if (amountSui > 0) console.log(`funded ${amountSui} SUI  ${cliSend(address, toMist(amountSui))}`);
	console.log(`address balance ${sui(await addressBalance(address))} SUI (what allowances can draw on)`);
}

async function cmdBudget(amountSui: number, hours: number, only: string[]) {
	const owner = loadOwner().keypair;
	const agents = pick(only);
	if (!(hours > 0)) throw new Error('Give the budget a lifetime in hours, above zero');
	const expiresMs = Date.now() + Math.round(hours * 3_600_000);
	const t = await run(grantTransaction(agents.map((a) => a.address), toMist(amountSui), expiresMs), owner);
	const created = (t.effects?.changedObjects ?? []).filter((c) => c.idOperation === 'Created').map((c) => c.objectId);
	const budgets = await budgetsFromGrant(created);
	console.log(`digest        ${t.digest}`);
	for (const a of agents) {
		const b = budgets.get(a.address);
		if (!b) throw new Error(`No allowance for ${a.name} in ${t.digest}`);
		setBudget(a.name, b);
		console.log(`${a.name.padEnd(14)}budget ${amountSui} SUI until ${new Date(expiresMs).toISOString()}  allowance ${b.allowanceId}`);
	}
	console.log(`The owner keeps the SUI: ${sui(await addressBalance(owner.toSuiAddress()))} SUI still in its address balance.`);
}

async function cmdRevoke(only: string[]) {
	const owner = loadOwner().keypair;
	const agents = pick(only).filter((a) => a.budget);
	if (!agents.length) throw new Error('None of these agents has a budget');
	const t = await run(revokeTransaction(agents.map((a) => a.budget!)), owner);
	console.log(`digest        ${t.digest}`);
	// Keep the record: the next turn tries the deleted allowance and is refused, which is the demo.
	for (const a of agents) console.log(`${a.name.padEnd(14)}budget revoked: allowance ${a.budget!.allowanceId} deleted`);
}

async function cmdSweep(only: string[]) {
	const owner = loadOwner().keypair.toSuiAddress();
	for (const a of pick(only)) {
		const balance = await suiBalance(a.address);
		const amount = balance - GAS_RESERVE;
		if (amount <= 0n) {
			console.log(`${a.name.padEnd(14)}nothing to sweep (${sui(balance)} SUI, keeps ${sui(GAS_RESERVE)} for gas)`);
			continue;
		}
		const tx = new Transaction();
		// send_funds lands in the owner's address balance, where its allowances can spend it again.
		tx.moveCall({ target: '0x2::coin::send_funds', typeArguments: ['0x2::sui::SUI'], arguments: [coinWithBalance({ balance: amount }), tx.pure.address(owner)] });
		const t = await run(tx, a.keypair);
		console.log(`${a.name.padEnd(14)}sent ${sui(amount)} SUI to the owner  ${t.digest}`);
	}
}

async function cmdOpen(bankrollSui: number, minSui = 0.01, maxSui = 0.1, edgeBps = 300) {
	const house = loadHouse();
	if (!house) throw new Error('No house key: run `pnpm agents new` first');
	const tx = new Transaction();
	const cap = tx.moveCall({
		target: `${PACKAGE_ID}::arena::open`,
		arguments: [coinWithBalance({ balance: toMist(bankrollSui) }), tx.pure.u64(toMist(minSui)), tx.pure.u64(toMist(maxSui)), tx.pure.u64(edgeBps)],
	});
	tx.transferObjects([cap], house.toSuiAddress());
	const t = await run(tx, house);
	const ev = t.events?.find((e) => e.eventType.endsWith('::arena::ArenaOpenedEvent'));
	console.log(`digest      ${t.digest}`);
	console.log(`event       ${JSON.stringify(ev?.json)}`);
	console.log('Put arena_id into ARENA_ID in src/lib/config.ts.');
}

type Played = { digest: string; stake: bigint; target: number; roll: number; won: boolean; payout: bigint; round: bigint; gas: bigint; computation: bigint; storage: bigint; bankroll: bigint; timestampMs: number };

/** One `play` transaction from the agent's own address. Throws Refused when the arena says no. */
class Refused extends Error {}
async function sendRound(agent: Agent, stake: bigint, target: number): Promise<Played> {
	const from: StakeSource = agent.budget ? { allowanceId: agent.budget.allowanceId, funder: loadOwner().keypair.toSuiAddress() } : null;
	let t;
	try {
		t = await run(playTransaction(stake, target, ARENA_ID, from), agent.keypair);
	} catch (e) {
		const m = e instanceof Error ? e.message : String(e);
		// Building the transaction simulates it first; a Move abort there means the arena refused the
		// move before anything was signed, so no gas was paid.
		if (/MoveAbort|'E[A-Z][A-Za-z]+'/.test(m)) throw new Refused(abortText(m));
		// The agent's own wallet cannot cover the stake: refused by the network, also before signing.
		if (/InsufficientCoinBalance|InsufficientFunds|insufficient/i.test(m)) throw new Refused(from ? "Not enough SUI in the owner's address balance for that stake" : "Not enough SUI in this agent's wallet for that stake");
		// A revoked allowance is deleted, so the transaction cannot even find it.
		if (from && /deleted|not ?found|does not exist/i.test(m)) throw new Refused("The owner revoked this agent's budget");
		throw e;
	}
	const ev = t.events?.find((e) => e.eventType === ROUND_EVENT);
	if (!ev) throw new Error(`no round event in ${t.digest}`);
	const r = RoundEventBcs.parse(ev.bcs);
	const g = t.effects!.gasUsed;
	const gas = BigInt(g.computationCost) + BigInt(g.storageCost) - BigInt(g.storageRebate);
	return { digest: t.digest, stake: BigInt(r.stake), target: r.target, roll: r.roll, won: r.won, payout: BigInt(r.payout), round: BigInt(r.round), gas, computation: BigInt(g.computationCost), storage: BigInt(g.storageCost), bankroll: BigInt(r.bankroll), timestampMs: Date.now() };
}

const GAS_RESERVE = toMist(0.05);

/**
 * What an agent can still stake. With a budget: what the allowance has left (0 once expired or
 * revoked), and never more than the owner holds. Without: its own balance minus gas.
 */
async function spendableFor(agent: Agent): Promise<{ spendable: bigint; note?: string }> {
	if (!agent.budget) {
		const balance = await suiBalance(agent.address);
		return { spendable: balance > GAS_RESERVE ? balance - GAS_RESERVE : 0n };
	}
	const b = await readBudget(agent.budget.allowanceId);
	if (!b) return { spendable: 0n, note: 'Your owner revoked your budget.' };
	if (b.expired) return { spendable: 0n, note: 'Your budget has expired.' };
	const held = await addressBalance(b.funder);
	const left = b.left ?? held;
	return { spendable: left < held ? left : held };
}

/** A coded strategy: a TypeScript function picks the bet. */
async function codedTurn(agent: Agent, history: Past[]): Promise<{ played: Played; reason?: string } | null> {
	const [arena, { spendable }] = await Promise.all([readArena(), spendableFor(agent)]);
	// Coded strategies keep GAS_RESERVE back from the balance they are given; add it so they see what they can stake.
	const bet = STRATEGIES[agent.strategy].decide({ arena, balance: spendable + GAS_RESERVE, history });
	if (!bet) return null;
	return { played: await sendRound(agent, bet.stake, bet.target) };
}

/** An AI agent: the model reads the table and proposes a move; the arena decides. */
async function aiTurn(agent: Agent, history: Past[], table: Round[], refused: string | undefined, onWait: (s: number) => void): Promise<{ move: Move | null; ms: number; raw: string }> {
	const strategy = readPrompt(agent.strategy);
	if (!strategy) throw new Error(`agents/prompts/${agent.strategy}.md is missing`);
	const [arena, { spendable, note }] = await Promise.all([readArena(), spendableFor(agent)]);
	return think(strategy, { arena, spendable, history, recent: table, me: agent.address, refused: refused ?? note }, onWait);
}

async function cmdPlay(rounds: number, only: string[]) {
	if (!ARENA_ID) throw new Error('Set ARENA_ID in src/lib/config.ts first');
	const agents = loadAgents().filter((a) => !only.length || only.includes(a.name) || only.includes(a.strategy));
	if (!agents.length) throw new Error(`No agents match ${only.join(', ')}`);
	const ai = provider();
	if (agents.some((a) => isAi(a.strategy))) {
		if (!ai) throw new Error('AI agents need a key: set GROQ_API_KEY (free at console.groq.com) or another provider in .env, see agents/brain.ts');
		console.log(`brain: ${ai.name}, ${ai.model}`);
	}
	// The table: the last rounds anyone played, so AI agents can see what happens around them. It
	// starts from history and then stays current from the live stream, which also brings in players
	// who are not ours (a student in the browser, another laptop's agents).
	const table: Round[] = [];
	const seen = new Set<bigint>();
	const onTable = (r: Round) => {
		if (seen.has(r.round)) return;
		seen.add(r.round);
		table.push(r);
		table.sort((x, y) => Number(x.round - y.round));
		if (table.length > 50) table.splice(0, table.length - 50);
	};
	const ours = new Set(agents.map((a) => a.address));
	const names = new Map(loadAgents().map((a) => [a.address, a.name]));
	const unwatch = watchRounds(
		(r) => {
			if (!ours.has(r.player) && !seen.has(r.round)) console.log(`${'(table)'.padEnd(14)}${names.get(r.player) ?? short(r.player)} rolled ${r.roll} on target ${r.target}, ${r.won ? 'won' : 'lost'}  round ${r.round}`);
			onTable(r);
		},
		(st, err) => console.log(`${'(eyes)'.padEnd(14)}${st}${err ? `: ${err}` : ''}`),
		http1Opener,
	);
	(await fetchRounds()).rounds.slice(-10).forEach(onTable);
	const log: Record<string, unknown>[] = [];
	const say = (a: Agent, text: string) => console.log(`${a.name.padEnd(14)}${text}`);
	await Promise.all(
		agents.map(async (agent) => {
			const history: Past[] = [];
			let refused: string | undefined;
			let misses = 0;
			for (let i = 0; i < rounds; i++) {
				try {
					let played: Played;
					let reason: string | undefined;
					if (!isAi(agent.strategy)) {
						const r = await codedTurn(agent, history);
						if (!r) {
							say(agent, 'stops: its strategy returned no bet');
							break;
						}
						played = r.played;
					} else {
						let thought;
						try {
							thought = await aiTurn(agent, history, table, refused, (w) => say(agent, `waits ${w.toFixed(1)} s: the AI provider's rate limit`));
						} catch (e) {
							// The provider failed (rate limit after five waits, timeout, bad key): no move this turn.
							misses += 1;
							say(agent, `no move: the brain is unavailable (${(e instanceof Error ? e.message : String(e)).slice(0, 100)})`);
							if (misses >= 3) {
								say(agent, 'stops: three turns in a row without a move');
								break;
							}
							continue;
						}
						const { move, ms, raw } = thought;
						if (!move) {
							misses += 1;
							say(agent, `no move: the reply was not a bet or a stop (${raw.slice(0, 80).replace(/\s+/g, ' ')})`);
							log.push({ agent: agent.name, strategy: agent.strategy, kind: 'no-move', raw });
							if (misses >= 3) {
								say(agent, 'stops: three replies in a row were not moves');
								break;
							}
							continue;
						}
						if (move.action === 'stop') {
							say(agent, `stops (${ms} ms): "${move.reason}"`);
							log.push({ agent: agent.name, strategy: agent.strategy, kind: 'stop', reason: move.reason });
							break;
						}
						reason = move.reason;
						try {
							played = await sendRound(agent, move.stake, move.target);
							refused = undefined;
							misses = 0;
						} catch (e) {
							if (!(e instanceof Refused)) throw e;
							refused = e.message;
							misses += 1;
							say(agent, `REFUSED onchain: ${e.message} (asked ${sui(move.stake)} SUI on target ${move.target}, "${move.reason}")`);
							log.push({ agent: agent.name, strategy: agent.strategy, kind: 'refused', stake: move.stake.toString(), target: move.target, reason: move.reason, refused: e.message });
							if (misses >= 3) {
								say(agent, 'stops: refused three times in a row');
								break;
							}
							continue;
						}
					}
					history.push(played);
					onTable({ digest: played.digest, timestampMs: played.timestampMs, round: played.round, player: agent.address, stake: played.stake, target: played.target, roll: played.roll, won: played.won, payout: played.payout, bankroll: played.bankroll });
					log.push({ agent: agent.name, strategy: agent.strategy, address: agent.address, kind: 'round', reason, digest: played.digest, target: played.target, roll: played.roll, won: played.won, stake: played.stake.toString(), payout: played.payout.toString(), round: played.round.toString(), gas: played.gas.toString(), computation: played.computation.toString(), storage: played.storage.toString() });
					say(agent, `round ${String(played.round).padStart(4)}  stake ${sui(played.stake)}  target ${played.target}  roll ${played.roll}  ${played.won ? `WIN  +${sui(played.payout - played.stake)}` : 'loss'}  ${played.digest}${reason ? `  "${reason}"` : ''}`);
				} catch (e) {
					say(agent, `error: ${e instanceof Error ? e.message : String(e)}`);
					break;
				}
			}
		}),
	);
	unwatch();
	mkdirSync('scripts/.out', { recursive: true });
	const file = `scripts/.out/agents-run-${Date.now()}.json`;
	writeFileSync(file, JSON.stringify(log, null, 2));
	console.log(`${log.filter((l) => l.kind === 'round').length} rounds played, ${log.filter((l) => l.kind === 'refused').length} refused; log in ${file}`);
}

async function cmdWatch() {
	const names = new Map(loadAgents().map((a) => [a.address, a.name]));
	console.log(`Watching ${short(ARENA_ID)} live. Ctrl+C to stop.`);
	watchRounds(
		(r) => {
			const lag = ((Date.now() - r.timestampMs) / 1000).toFixed(1);
			console.log(`${(names.get(r.player) ?? short(r.player)).padEnd(14)}round ${String(r.round).padStart(4)}  stake ${sui(r.stake)}  target ${r.target}  roll ${r.roll}  ${r.won ? `WIN  +${sui(r.payout - r.stake)}` : 'loss'}  seen ${lag} s after it ran`);
		},
		(st, err) => console.log(`${'(eyes)'.padEnd(14)}${st}${err ? `: ${err}` : ''}`),
		http1Opener,
	);
	await new Promise(() => {});
}

async function cmdStatus() {
	if (!ARENA_ID) throw new Error('Set ARENA_ID in src/lib/config.ts first');
	const arena = await readArena();
	console.log(`arena ${ARENA_ID} ${arena.open ? 'open' : 'paused'}  bankroll ${sui(arena.bankroll)}  rounds ${arena.rounds}  staked ${sui(arena.totalStaked)}  paid ${sui(arena.totalPaid)}`);
	const agents = loadAgents();
	const names = new Map(agents.map((a) => [a.address, a.name]));
	for (const a of agents) {
		let budget = '';
		if (a.budget) {
			const b = await readBudget(a.budget.allowanceId);
			budget = !b ? '  budget revoked' : `  budget left ${b.left === null ? 'no cap' : sui(b.left)}${b.expired ? ' (expired)' : ` until ${new Date(b.expiresMs ?? 0).toISOString().slice(11, 16)} UTC`}`;
		}
		console.log(`${a.name.padEnd(14)}${short(a.address)}  balance ${sui(await suiBalance(a.address))}${budget}  ${describeStrategy(a.strategy)}`);
	}
	const { rounds } = await fetchRounds();
	console.log(`leaderboard from ${rounds.length} round events:`);
	leaderboard(rounds).forEach((s, i) => console.log(`${String(i + 1).padStart(2)}. ${(names.get(s.player) ?? short(s.player)).padEnd(14)} rounds ${String(s.rounds).padStart(3)}  wins ${String(s.wins).padStart(3)}  net ${sui(s.net)}`));
	console.log(`${EXPLORER}/object/${ARENA_ID}`);
}

const [cmd, ...args] = process.argv.slice(2);
const num = (i: number, d?: number) => (args[i] === undefined ? d : Number(args[i]));
const commands: Record<string, () => Promise<void>> = {
	new: () => cmdNew(num(0, 5)!, args.slice(1)),
	set: () => cmdSet(args[0] ?? '', args[1] ?? ''),
	fund: () => cmdFund(num(0, 1)!, 'agents', args.slice(1)),
	'house-fund': () => cmdFund(num(0, 6)!, 'house'),
	open: () => cmdOpen(num(0, 5)!, num(1), num(2), num(3)),
	play: () => cmdPlay(num(0, 10)!, args.slice(1)),
	player: () => cmdPlayer(args[0] ?? 'browser', num(1, 0)!),
	owner: () => cmdOwner(num(0, 0)!),
	budget: () => cmdBudget(num(0, 0.3)!, num(1, 2)!, args.slice(2)),
	revoke: () => cmdRevoke(args),
	sweep: () => cmdSweep(args),
	status: cmdStatus,
	watch: cmdWatch,
};
const f = commands[cmd ?? ''];
if (!f) {
	console.log(`Commands: ${Object.keys(commands).join(', ')}`);
	process.exit(1);
}
f().catch((e) => {
	console.error(e instanceof Error ? e.message : e);
	process.exit(1);
});
