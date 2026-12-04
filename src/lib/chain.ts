// Reads from chain: the arena object over gRPC (BCS, not JSON, so it is the same on every API),
// and every round over GraphQL. The leaderboard is built from events alone, no database.
import { bcs } from '@mysten/sui/bcs';
import { SuiGrpcClient } from '@mysten/sui/grpc';
import { ARENA_ID, GRAPHQL_URL, GRPC_URL, NETWORK, ROUND_EVENT } from './config';

export const client = new SuiGrpcClient({ network: NETWORK, baseUrl: GRPC_URL });

const ArenaBcs = bcs.struct('Arena', {
	id: bcs.Address,
	state: bcs.enum('ArenaState', { Open: null, Paused: null }),
	bankroll: bcs.u64(),
	min_stake: bcs.u64(),
	max_stake: bcs.u64(),
	edge_bps: bcs.u64(),
	rounds: bcs.u64(),
	total_staked: bcs.u64(),
	total_paid: bcs.u64(),
});

export type Arena = {
	id: string;
	open: boolean;
	bankroll: bigint;
	minStake: bigint;
	maxStake: bigint;
	edgeBps: bigint;
	rounds: bigint;
	totalStaked: bigint;
	totalPaid: bigint;
};

export async function readArena(arenaId = ARENA_ID): Promise<Arena> {
	const { object } = await client.core.getObject({ objectId: arenaId, include: { content: true } });
	if (!object.type.endsWith('::arena::Arena') || !object.content) throw new Error(`${arenaId} is not a Dice Arena`);
	const a = ArenaBcs.parse(object.content);
	return {
		id: a.id,
		open: a.state.$kind === 'Open',
		bankroll: BigInt(a.bankroll),
		minStake: BigInt(a.min_stake),
		maxStake: BigInt(a.max_stake),
		edgeBps: BigInt(a.edge_bps),
		rounds: BigInt(a.rounds),
		totalStaked: BigInt(a.total_staked),
		totalPaid: BigInt(a.total_paid),
	};
}

export async function suiBalance(owner: string): Promise<bigint> {
	const { balance } = await client.core.getBalance({ owner, coinType: '0x2::sui::SUI' });
	return BigInt(balance.balance);
}

export const RoundEventBcs = bcs.struct('RoundPlayedEvent', {
	arena_id: bcs.Address,
	round: bcs.u64(),
	player: bcs.Address,
	stake: bcs.u64(),
	target: bcs.u8(),
	roll: bcs.u8(),
	won: bcs.bool(),
	payout: bcs.u64(),
	bankroll: bcs.u64(),
});

export type Round = {
	digest: string;
	timestampMs: number;
	round: bigint;
	player: string;
	stake: bigint;
	target: number;
	roll: number;
	won: boolean;
	payout: bigint;
	bankroll: bigint;
};

async function gql<T>(query: string, variables: Record<string, unknown>): Promise<T> {
	const r = await fetch(GRAPHQL_URL, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ query, variables }) });
	if (!r.ok) throw new Error(`GraphQL ${r.status}`);
	const j = (await r.json()) as { data?: T; errors?: { message: string }[] };
	if (j.errors?.length) throw new Error(j.errors[0].message);
	return j.data as T;
}

type EvPage = {
	events: {
		pageInfo: { hasNextPage: boolean; endCursor: string | null };
		nodes: { timestamp: string; transaction: { digest: string } | null; contents: { json: Record<string, unknown> } }[];
	};
};

const ROUNDS_QUERY = `query($t: String!, $after: String) {
  events(first: 50, after: $after, filter: { type: $t }) {
    pageInfo { hasNextPage endCursor }
    nodes { timestamp transaction { digest } contents { json } }
  }
}`;

function toRound(e: EvPage['events']['nodes'][number]): Round {
	const j = e.contents.json as Record<string, string | number | boolean>;
	return {
		digest: e.transaction?.digest ?? '',
		timestampMs: Date.parse(e.timestamp),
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

/**
 * Every round this arena has played, oldest first. Pass the cursor from the last call to fetch
 * only what is new. Events of other arenas from the same package are skipped.
 */
export async function fetchRounds(after: string | null = null, arenaId = ARENA_ID): Promise<{ rounds: Round[]; cursor: string | null }> {
	const rounds: Round[] = [];
	let cursor = after;
	for (;;) {
		const d = await gql<EvPage>(ROUNDS_QUERY, { t: ROUND_EVENT, after: cursor });
		for (const e of d.events.nodes) if ((e.contents.json as { arena_id?: string }).arena_id === arenaId) rounds.push(toRound(e));
		if (d.events.pageInfo.endCursor) cursor = d.events.pageInfo.endCursor;
		if (!d.events.pageInfo.hasNextPage) break;
	}
	return { rounds, cursor };
}

export type Standing = { player: string; rounds: number; wins: number; staked: bigint; paid: bigint; net: bigint; best: bigint };

/** Rank players by net result (paid back minus staked), from rounds only. */
export function leaderboard(rounds: Round[]): Standing[] {
	const by = new Map<string, Standing>();
	for (const r of rounds) {
		const s = by.get(r.player) ?? { player: r.player, rounds: 0, wins: 0, staked: 0n, paid: 0n, net: 0n, best: 0n };
		s.rounds += 1;
		s.staked += r.stake;
		if (r.won) {
			s.wins += 1;
			s.paid += r.payout;
			if (r.payout - r.stake > s.best) s.best = r.payout - r.stake;
		}
		s.net = s.paid - s.staked;
		by.set(r.player, s);
	}
	return [...by.values()].sort((a, b) => (b.net > a.net ? 1 : b.net < a.net ? -1 : b.rounds - a.rounds));
}
