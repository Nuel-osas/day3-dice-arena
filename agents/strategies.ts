// A strategy looks at the arena, its own balance and its own past rounds, and returns a stake and a
// target, or null to stop. Write your own at the bottom and add it to STRATEGIES.
import type { Arena } from '../src/lib/chain';
import { toMist, winChance } from '../src/lib/game';

export type Past = { stake: bigint; target: number; won: boolean; payout: bigint };
export type View = { arena: Arena; balance: bigint; history: Past[] };
export type Bet = { stake: bigint; target: number } | null;
export type Strategy = { name: string; describe: string; decide: (v: View) => Bet };

/** Keep enough for gas, and never stake outside the arena's limits. */
const GAS_RESERVE = toMist(0.05);
function fit(v: View, stake: bigint, target: number): Bet {
	if (!v.arena.open) return null;
	let s = stake < v.arena.minStake ? v.arena.minStake : stake;
	if (s > v.arena.maxStake) s = v.arena.maxStake;
	if (v.balance < s + GAS_RESERVE) return null;
	return { stake: s, target };
}

export const steady: Strategy = {
	name: 'steady',
	describe: 'Target 1 (wins 5 times in 6), a small flat stake',
	decide: (v) => fit(v, toMist(0.02), 1),
};

export const coinflip: Strategy = {
	name: 'coinflip',
	describe: 'Target 3 (wins half the time), a flat stake',
	decide: (v) => fit(v, toMist(0.03), 3),
};

export const longshot: Strategy = {
	name: 'longshot',
	describe: 'Target 5 (wins 1 time in 6, pays almost 6x), the minimum stake',
	decide: (v) => fit(v, v.arena.minStake, 5),
};

export const martingale: Strategy = {
	name: 'martingale',
	describe: 'Target 3, doubles the stake after every loss and resets after a win, until a limit stops it',
	decide: (v) => {
		let streak = 0;
		for (let i = v.history.length - 1; i >= 0 && !v.history[i].won; i--) streak++;
		return fit(v, v.arena.minStake * 2n ** BigInt(streak), 3);
	},
};

// Your coded strategy: read v.arena (bankroll, limits, edge), v.balance and v.history.
// winChance(target) and payoutFor(stake, target, v.arena.edgeBps) from src/lib/game help.
// (A strategy in plain English for the AI goes in agents/prompts/mine.md instead.)
export const custom: Strategy = {
	name: 'custom',
	describe: 'Yours to write, in TypeScript',
	decide: (v) => fit(v, v.arena.minStake, winChance(2) > 0.5 ? 2 : 3),
};

export const STRATEGIES: Record<string, Strategy> = { steady, coinflip, longshot, martingale, custom };
export const SAMPLE_ORDER = ['steady', 'coinflip', 'longshot', 'martingale'];
