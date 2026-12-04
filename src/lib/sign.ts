// The one path a round from the browser takes: build with our client, simulate, hand the exact bytes
// to the wallet, execute, wait, and read the round from its event. A round that would abort (target
// out of range, stake outside the limits, a paused arena) is stopped at the simulation, so the wallet
// is never asked to sign a failure. The simulated roll is not the real one: validators draw the real
// randomness when the transaction runs, so simulating cannot be used to pick winning rolls.
import { fromBase64 } from '@mysten/sui/utils';
import { Transaction } from '@mysten/sui/transactions';
import type { SuiSignAndExecuteTransactionFeature, SuiSignTransactionFeature } from '@mysten/wallet-standard';
import { client, RoundEventBcs } from './chain';
import { CHAIN, ROUND_EVENT } from './config';
import type { Connected } from './wallet';

export type Stage = 'building' | 'signing' | 'executing' | 'waiting';
export type Played = { digest: string; roll: number; won: boolean; payout: bigint; stake: bigint; target: number; round: bigint };

type Status = { success: boolean; error: { message: string } | null };

/** "MoveAbort in 4th command, 'EStakeTooLow': The stake is below the arena minimum, in '0x..'" -> the readable part. */
export function abortText(message: string): string {
	const named = message.match(/'(E[A-Za-z]+)': ([^,]+?)(?:, in '|$)/);
	return named ? named[2] : message;
}

export async function playRound(who: Connected, tx: Transaction, onStage: (s: Stage) => void): Promise<Played> {
	onStage('building');
	tx.setSenderIfNotSet(who.address);
	let bytes: Uint8Array;
	try {
		bytes = await tx.build({ client });
	} catch (e) {
		throw new Error(`This round would fail, so nothing was signed: ${abortText(e instanceof Error ? e.message : String(e))}`);
	}
	const sim = await client.core.simulateTransaction({ transaction: bytes, include: { effects: true } });
	const status = (sim.Transaction ?? sim.FailedTransaction)?.effects?.status as Status | undefined;
	if (!status?.success) throw new Error(`This round would fail, so nothing was signed: ${abortText(status?.error?.message ?? 'no status')}`);

	onStage('signing');
	const signTx = who.wallet.features['sui:signTransaction'] as SuiSignTransactionFeature['sui:signTransaction'] | undefined;
	const signExec = who.wallet.features['sui:signAndExecuteTransaction'] as SuiSignAndExecuteTransactionFeature['sui:signAndExecuteTransaction'] | undefined;
	const transaction = Transaction.from(bytes);
	let digest: string;
	if (signTx) {
		const signed = await signTx.signTransaction({ transaction, account: who.account, chain: CHAIN });
		onStage('executing');
		const r = await client.core.executeTransaction({ transaction: fromBase64(signed.bytes), signatures: [signed.signature] });
		digest = (r.Transaction ?? r.FailedTransaction)!.digest;
	} else if (signExec) {
		const r = await signExec.signAndExecuteTransaction({ transaction, account: who.account, chain: CHAIN });
		digest = r.digest;
	} else {
		throw new Error(`${who.wallet.name} cannot sign Sui transactions`);
	}

	onStage('waiting');
	const done = await client.core.waitForTransaction({ digest, include: { effects: true, events: true }, timeout: 60_000 });
	const t = done.Transaction ?? done.FailedTransaction;
	const st = t?.effects?.status as Status | undefined;
	if (st && !st.success) throw new Error(`The round ran and failed: ${abortText(st.error?.message ?? '')} (${digest})`);
	const ev = t?.events?.find((e) => e.eventType === ROUND_EVENT);
	if (!ev) throw new Error(`No round event in ${digest}`);
	const r = RoundEventBcs.parse(ev.bcs);
	return { digest, roll: r.roll, won: r.won, payout: BigInt(r.payout), stake: BigInt(r.stake), target: r.target, round: BigInt(r.round) };
}
