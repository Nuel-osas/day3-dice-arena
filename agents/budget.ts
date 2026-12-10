// Layer 4, the budget: the owner keeps the money and gives each agent an allowance, a capped and
// expiring right to spend from the owner's address balance (sui::allowance, live on testnet since
// protocol 137 and on mainnet since 9 October 2026). The agent stakes from the allowance and pays
// only gas from its own wallet. The cap and the expiry are checked onchain on every spend, and the
// owner can revoke at any time. Nothing here trusts the agent or the model to stay inside the limit.
import { bcs } from '@mysten/sui/bcs';
import { Transaction } from '@mysten/sui/transactions';
import { normalizeStructTag } from '@mysten/sui/utils';
import { client } from '../src/lib/chain';

export const SUI_BALANCE = '0x2::balance::Balance<0x2::sui::SUI>';
const ALLOWANCE_TYPE = normalizeStructTag(`0x2::allowance::Allowance<${SUI_BALANCE}>`);
const CAP_TYPE = normalizeStructTag(`0x2::allowance::AllowanceCap<${SUI_BALANCE}>`);

const Window = bcs.enum('Window', { PeriodicMs: bcs.u64(), CalendarMonths: bcs.u8() });
const RateLimit = bcs.enum('RateLimit', {
	Windowed: bcs.struct('Windowed', { limit: bcs.u256(), spent: bcs.u256(), anchor_ms: bcs.option(bcs.u64()), index: bcs.u64(), window: Window }),
});
const AllowanceBcs = bcs.struct('Allowance', {
	id: bcs.Address,
	settings: bcs.struct('Settings', {
		funder: bcs.Address,
		spender: bcs.option(bcs.Address),
		app: bcs.option(bcs.struct('TypeName', { name: bcs.string() })),
		lifetime_cap: bcs.option(bcs.u256()),
		start_timestamp_ms: bcs.option(bcs.u64()),
		expiration_timestamp_ms: bcs.option(bcs.u64()),
		rate_limit: bcs.option(RateLimit),
		name: bcs.string(),
	}),
	current_spend: bcs.u256(),
});
const CapBcs = bcs.struct('AllowanceCap', { id: bcs.Address, allowance: bcs.Address });

export type Budget = { allowanceId: string; capId: string };

export type BudgetState = {
	allowanceId: string;
	funder: string;
	spender: string | null;
	cap: bigint | null;
	spent: bigint;
	/** Cap minus spent, or null with no cap. */
	left: bigint | null;
	expiresMs: number | null;
	expired: boolean;
};

/** Reads an allowance from chain. Null means it no longer exists: revoked. */
export async function readBudget(allowanceId: string): Promise<BudgetState | null> {
	let object;
	try {
		({ object } = await client.core.getObject({ objectId: allowanceId, include: { content: true } }));
	} catch (e) {
		if (/not found|deleted|does not exist/i.test(e instanceof Error ? e.message : String(e))) return null;
		throw e;
	}
	if (normalizeStructTag(object.type) !== ALLOWANCE_TYPE || !object.content) throw new Error(`${allowanceId} is not a SUI allowance`);
	const a = AllowanceBcs.parse(object.content);
	const cap = a.settings.lifetime_cap == null ? null : BigInt(a.settings.lifetime_cap);
	const spent = BigInt(a.current_spend);
	const expiresMs = a.settings.expiration_timestamp_ms == null ? null : Number(a.settings.expiration_timestamp_ms);
	return {
		allowanceId,
		funder: a.settings.funder,
		spender: a.settings.spender ?? null,
		cap,
		spent,
		left: cap === null ? null : cap > spent ? cap - spent : 0n,
		expiresMs,
		expired: expiresMs !== null && Date.now() >= expiresMs,
	};
}

/** One transaction from the owner: an allowance per agent, each with a lifetime cap and an expiry. */
export function grantTransaction(spenders: string[], capMist: bigint, expiresMs: number): Transaction {
	if (capMist <= 0n) throw new Error('A budget must be above zero');
	const tx = new Transaction();
	for (const spender of spenders) {
		const noRateLimit = tx.moveCall({ target: '0x1::option::none', typeArguments: ['0x2::allowance::RateLimit'] });
		tx.moveCall({
			target: '0x2::allowance::new',
			typeArguments: [SUI_BALANCE],
			arguments: [
				tx.pure.string('Dice Arena agent budget'),
				tx.pure.address(spender),
				tx.pure.option('u256', capMist),
				tx.pure.option('u64', null),
				tx.pure.option('u64', BigInt(expiresMs)),
				noRateLimit,
			],
		});
	}
	return tx;
}

/** After a grant: which allowance and which cap belong to which agent, read back from chain. */
export async function budgetsFromGrant(createdIds: string[]): Promise<Map<string, Budget>> {
	const { objects } = await client.core.getObjects({ objectIds: createdIds, include: { content: true } });
	const bySpender = new Map<string, string>();
	const capByAllowance = new Map<string, string>();
	for (const o of objects) {
		if (o instanceof Error || !o.content) continue;
		const t = normalizeStructTag(o.type);
		if (t === ALLOWANCE_TYPE) {
			const a = AllowanceBcs.parse(o.content);
			if (a.settings.spender) bySpender.set(a.settings.spender, o.objectId);
		} else if (t === CAP_TYPE) {
			const c = CapBcs.parse(o.content);
			capByAllowance.set(c.allowance, o.objectId);
		}
	}
	const out = new Map<string, Budget>();
	for (const [spender, allowanceId] of bySpender) {
		const capId = capByAllowance.get(allowanceId);
		if (capId) out.set(spender, { allowanceId, capId });
	}
	return out;
}

/** The owner ends a budget for good: the allowance and its cap are deleted. */
export function revokeTransaction(budgets: Budget[]): Transaction {
	const tx = new Transaction();
	for (const b of budgets) {
		tx.moveCall({ target: '0x2::allowance::revoke', typeArguments: [SUI_BALANCE], arguments: [tx.object(b.capId), tx.object(b.allowanceId)] });
	}
	return tx;
}

/**
 * The owner's SUI an allowance can draw on. Allowances spend only from the address balance (where
 * send-funds and the arena's payouts land), not from coin objects.
 */
export async function addressBalance(owner: string): Promise<bigint> {
	const { balance } = await client.core.getBalance({ owner, coinType: '0x2::sui::SUI' });
	return BigInt(balance.addressBalance);
}
