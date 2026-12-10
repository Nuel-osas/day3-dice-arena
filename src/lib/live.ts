// Layer 6, the eyes: every round as it lands on chain, pushed by Sui's GraphQL subscriptions
// instead of asked for every few seconds. Subscriptions are Server-Sent Events over a POST to
// /graphql/subscriptions, so the browser's EventSource (GET only) cannot open them; fetch streams
// the body instead. Works in the browser and in Node. Measured 10 Dec 2026 on testnet: a round
// arrived about a second after it executed, with a keep-alive comment every 15 seconds.
import { GRAPHQL_URL, ROUND_EVENT, ARENA_ID } from './config';
import type { Round } from './chain';

export const SUBSCRIPTIONS_URL = `${GRAPHQL_URL}/subscriptions`;

const ROUNDS_SUBSCRIPTION = `subscription($t: String!, $after: String, $cp: UInt53) {
  events(filter: { type: $t, afterCheckpoint: $cp }, after: $after) {
    cursor
    node { timestamp transaction { digest } contents { json } }
  }
}`;

type Edge = { cursor: string; node: { timestamp: string; transaction: { digest: string } | null; contents: { json: Record<string, unknown> } } | null };

function toRound(n: NonNullable<Edge['node']>): Round {
	const j = n.contents.json as Record<string, string | number | boolean>;
	return {
		digest: n.transaction?.digest ?? '',
		timestampMs: Date.parse(n.timestamp),
		round: BigInt(j.round as string),
		player: String(j.player),
		stake: BigInt(j.stake as string),
		target: Number(j.target),
		roll: Number(j.roll),
		won: j.won === true,
		payout: BigInt(j.payout as string),
		bankroll: BigInt(j.bankroll as string),
	};
}

/** How a stream is opened: a POST that returns a streaming Response. The browser uses fetch. */
export type Opener = (url: string, body: string, signal: AbortSignal) => Promise<Response>;

const fetchOpener: Opener = (url, body, signal) =>
	fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'text/event-stream' }, body, signal });

/** Reads one SSE stream to its end. Resolves when the server completes it; throws on errors. */
async function stream(open: Opener, after: string | null, cp: number | null, onEdge: (e: Edge) => void, signal: AbortSignal, onOpen: () => void): Promise<void> {
	const res = await open(SUBSCRIPTIONS_URL, JSON.stringify({ query: ROUNDS_SUBSCRIPTION, variables: { t: ROUND_EVENT, after, cp } }), signal);
	if (!res.ok || !res.body) throw new Error(`Subscription HTTP ${res.status}`);
	if (!res.headers.get('content-type')?.includes('text/event-stream')) throw new Error('Expected an event stream');
	onOpen();
	const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
	let buf = '';
	try {
		for (;;) {
			const { value, done } = await reader.read();
			if (done) return;
			buf = (buf + value).replace(/\r\n/g, '\n');
			let sep: number;
			while ((sep = buf.indexOf('\n\n')) !== -1) {
				const frame = buf.slice(0, sep);
				buf = buf.slice(sep + 2);
				let event = 'message';
				const data: string[] = [];
				for (const line of frame.split('\n')) {
					if (line.startsWith('event:')) event = line.slice(6).trim();
					else if (line.startsWith('data:')) data.push(line.slice(5).replace(/^ /, ''));
				}
				if (event === 'complete') return;
				if (!data.length) continue; // a keep-alive comment
				const payload = JSON.parse(data.join('\n')) as { data?: { events: Edge }; errors?: { message: string }[] };
				if (event === 'error' || payload.errors?.length) throw new Error(payload.errors?.[0]?.message ?? 'Subscription rejected');
				if (payload.data) onEdge(payload.data.events);
			}
		}
	} finally {
		await reader.cancel().catch(() => {});
	}
}

export type LiveStatus = 'connecting' | 'live' | 'reconnecting';

/**
 * Calls onRound for every round of this arena from now on, live. With afterCheckpoint, the server
 * first replays the rounds after that checkpoint, then goes live. On a dropped stream it reconnects
 * from the last cursor, so nothing is missed or repeated. Stop it with the returned function.
 */
export function watchRounds(
	onRound: (r: Round) => void,
	onStatus: (s: LiveStatus, error?: string) => void = () => {},
	open: Opener = fetchOpener,
	arenaId = ARENA_ID,
	afterCheckpoint: number | null = null,
): () => void {
	const ctrl = new AbortController();
	let cursor: string | null = null;
	(async () => {
		let delay = 1000;
		onStatus('connecting');
		while (!ctrl.signal.aborted) {
			try {
				await stream(
					open,
					cursor,
					cursor ? null : afterCheckpoint,
					(e) => {
						cursor = e.cursor;
						if (e.node && (e.node.contents.json as { arena_id?: string }).arena_id === arenaId) onRound(toRound(e.node));
					},
					ctrl.signal,
					() => {
						delay = 1000;
						onStatus('live');
					},
				);
			} catch (e) {
				if (ctrl.signal.aborted) return;
				onStatus('reconnecting', e instanceof Error ? e.message : String(e));
			}
			if (ctrl.signal.aborted) return;
			await new Promise((r) => setTimeout(r, delay));
			delay = Math.min(delay * 2, 15_000);
		}
	})();
	return () => ctrl.abort();
}
