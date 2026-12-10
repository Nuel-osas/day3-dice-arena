// The game's rules in TypeScript, mirroring dice_arena::arena so agents and the app agree with chain.
import { coinWithBalance, Transaction } from '@mysten/sui/transactions';
import { ARENA_ID, MIST_PER_SUI, PACKAGE_ID } from './config';

export const DIE_SIDES = 6;
export const MIN_TARGET = 1;
export const MAX_TARGET = 5;
const BPS = 10_000n;

/** Total paid back on a win, stake included. Same integer math as arena::payout_for. */
export function payoutFor(stake: bigint, target: number, edgeBps: bigint): bigint {
	if (!Number.isInteger(target) || target < MIN_TARGET || target > MAX_TARGET) throw new Error('Pick a target from 1 to 5');
	return (stake * BigInt(DIE_SIDES) * (BPS - edgeBps)) / (BigInt(DIE_SIDES - target) * BPS);
}

/** The chance that one die rolls above the target. */
export const winChance = (target: number) => (DIE_SIDES - target) / DIE_SIDES;

/** Where a stake comes from: the sender's own SUI, or an owner's allowance the sender may spend. */
export type StakeSource = { allowanceId: string; funder: string } | null;

/**
 * One round. `play` takes the Random object at 0x8 and must be the last Move call: Sui rejects a
 * transaction with anything but TransferObjects or MergeCoins after it. The stake is drawn from the
 * sender's balance (address balance or coins) by coinWithBalance, or, for an agent with a budget,
 * from the owner's address balance through the allowance; the allowance calls come before `play`.
 */
export function playTransaction(stake: bigint, target: number, arenaId = ARENA_ID, from: StakeSource = null): Transaction {
	if (!arenaId) throw new Error('No arena id set in src/lib/config.ts');
	const tx = new Transaction();
	const coin = from ? tx.coin({ allowance: { objectId: from.allowanceId, funder: from.funder }, balance: stake }) : coinWithBalance({ balance: stake });
	tx.moveCall({
		target: `${PACKAGE_ID}::arena::play`,
		arguments: [tx.object(arenaId), coin, tx.pure.u8(target), tx.object.random()],
	});
	return tx;
}

export const sui = (mist: bigint, digits = 3) => {
	const neg = mist < 0n;
	const v = neg ? -mist : mist;
	const whole = v / MIST_PER_SUI;
	const frac = (v % MIST_PER_SUI).toString().padStart(9, '0').slice(0, digits);
	return `${neg ? '-' : ''}${whole}${digits ? '.' + frac : ''}`;
};

export const toMist = (suiAmount: number) => BigInt(Math.round(suiAmount * 1e9));
