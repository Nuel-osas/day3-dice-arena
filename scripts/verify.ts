// pnpm verify: checks Dice Arena against Sui testnet without moving money. Every write is a
// simulation. Ends in PASS only if every check passes.
import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { coinWithBalance, Transaction } from '@mysten/sui/transactions';
import { deriveObjectID } from '@mysten/sui/utils';
import { client, fetchRounds, leaderboard, readArena } from '../src/lib/chain';
import { ARENA_ID, GRAPHQL_URL, PACKAGE_ID } from '../src/lib/config';
import { payoutFor, playTransaction, toMist } from '../src/lib/game';
import { parseMove } from '../agents/brain';
import { http1Opener } from '../agents/http1';
import { watchRounds } from '../src/lib/live';

const results: { check: string; ok: boolean; detail: string }[] = [];
const check = (name: string, ok: boolean, detail: string) => {
	results.push({ check: name, ok, detail });
	console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}: ${detail}`);
};

type Status = { success: boolean; error: { message: string } | null };
async function simulate(tx: Transaction, sender: string): Promise<Status> {
	tx.setSender(sender);
	try {
		const bytes = await tx.build({ client });
		const sim = await client.core.simulateTransaction({ transaction: bytes, include: { effects: true } });
		return ((sim.Transaction ?? sim.FailedTransaction)?.effects?.status as Status) ?? { success: false, error: { message: 'no status' } };
	} catch (e) {
		return { success: false, error: { message: e instanceof Error ? e.message : String(e) } };
	}
}

async function gql<T>(query: string, variables: Record<string, unknown>): Promise<T> {
	const r = await fetch(GRAPHQL_URL, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ query, variables }) });
	return ((await r.json()) as { data: T }).data;
}

async function main() {
	// 1. The package and the arena.
	const pkg = await client.core.getObject({ objectId: PACKAGE_ID });
	check('package is on testnet', pkg.object.type === 'package', `${PACKAGE_ID.slice(0, 10)}... type ${pkg.object.type}`);

	const obj = await client.core.getObject({ objectId: ARENA_ID });
	const shared = (obj.object.owner as { $kind?: string }).$kind === 'Shared';
	check('arena is a shared Dice Arena of this package', obj.object.type === `${PACKAGE_ID}::arena::Arena` && shared, `${obj.object.type.split('::').slice(1).join('::')}, owner ${(obj.object.owner as { $kind?: string }).$kind}`);

	const arena = await readArena();

	// 2. The admin cap is the object derived from the arena id, as derived_object::claim made it.
	const capId = deriveObjectID(ARENA_ID, `${PACKAGE_ID}::arena::ArenaAdminCapKey`, new Uint8Array([0]));
	const cap = await client.core.getObject({ objectId: capId }).catch(() => null);
	check('admin cap sits at the address derived from the arena id', cap?.object.type === `${PACKAGE_ID}::arena::ArenaAdminCap`, `${capId.slice(0, 10)}...${capId.slice(-4)}`);

	// 3. Events add up to the arena's own counters.
	const { rounds } = await fetchRounds();
	const staked = rounds.reduce((s, r) => s + r.stake, 0n);
	const paid = rounds.reduce((s, r) => s + r.payout, 0n);
	check('one RoundPlayedEvent per round', BigInt(rounds.length) === arena.rounds, `${rounds.length} events, arena.rounds ${arena.rounds}`);
	check('events add up to total staked and total paid', staked === arena.totalStaked && paid === arena.totalPaid, `staked ${staked}, paid ${paid}`);

	type Ev = { events: { nodes: { contents: { json: Record<string, string> } }[] } };
	const evq = `query($t: String!) { events(first: 50, filter: { type: $t }) { nodes { contents { json } } } }`;
	const sum = async (name: string, field: string) =>
		(await gql<Ev>(evq, { t: `${PACKAGE_ID}::arena::${name}` })).events.nodes.filter((n) => n.contents.json.arena_id === ARENA_ID).reduce((s, n) => s + BigInt(n.contents.json[field]), 0n);
	const opened = await sum('ArenaOpenedEvent', 'bankroll');
	const funded = await sum('BankrollFundedEvent', 'amount');
	const withdrawn = await sum('BankrollWithdrawnEvent', 'amount');
	const expected = opened + funded - withdrawn + staked - paid;
	check('bankroll = opened + funded - withdrawn + staked - paid', expected === arena.bankroll, `${expected} vs ${arena.bankroll} on chain`);

	// 4. Every round follows the rules.
	const bad = rounds.filter((r) => r.won !== r.roll > r.target || r.roll < 1 || r.roll > 6 || r.payout !== (r.won ? payoutFor(r.stake, r.target, arena.edgeBps) : 0n));
	check('every round: win means roll above target, and the payout matches payout_for', bad.length === 0, bad.length ? `${bad.length} bad, first ${bad[0].digest}` : `${rounds.length} rounds checked`);
	const faces = [1, 2, 3, 4, 5, 6].map((f) => rounds.filter((r) => r.roll === f).length);
	check('rolls cover the die', faces.every((n) => n > 0) || rounds.length < 30, `faces 1..6: ${faces.join(' ')}`);
	const board = leaderboard(rounds);
	check('leaderboard nets add up to paid minus staked', board.reduce((s, x) => s + x.net, 0n) === paid - staked, `${board.length} players`);

	// 5. Simulations, no money moves. A sender with SUI is needed to build; use the busiest player.
	const sender = board.sort((a, b) => b.rounds - a.rounds)[0]?.player;
	if (sender) {
		const ok = await simulate(playTransaction(arena.minStake, 3), sender);
		check('a valid round simulates', ok.success, ok.error?.message ?? 'success');

		const t6 = await simulate(playTransaction(arena.minStake, 6), sender);
		check('target 6 aborts with ETargetOutOfRange', /ETargetOutOfRange/.test(t6.error?.message ?? ''), short(t6.error?.message));

		const low = await simulate(playTransaction(arena.minStake - 1n, 3), sender);
		check('a stake below the minimum aborts with EStakeTooLow', /EStakeTooLow/.test(low.error?.message ?? ''), short(low.error?.message));

		// What an AI agent hits when it asks for more than the arena allows.
		const high = await simulate(playTransaction(arena.maxStake + 1n, 3), sender);
		check('a stake above the maximum aborts with EStakeTooHigh', /EStakeTooHigh/.test(high.error?.message ?? ''), short(high.error?.message));

		// The PTB rule: nothing but TransferObjects or MergeCoins may follow a call that takes Random.
		const chained = playTransaction(arena.minStake, 3);
		const extra = chained.add(coinWithBalance({ balance: 1n }));
		chained.moveCall({ target: '0x2::coin::value', typeArguments: ['0x2::sui::SUI'], arguments: [extra] });
		const after = await simulate(chained, sender);
		check('a Move call after the roll is rejected', !after.success, short(after.error?.message));
	}

	// 6. Budgets (allowances) from the 10 December class run: greedy-8 spent its whole 0.15 SUI, and
	// careful-9's was revoked. Addresses and ids are public; no key is needed to simulate.
	const OWNER = '0x7d1328fb7d6b6f62a5c9f4ecd911e908655e3ccf4a12b9dbfc3f300dae5240f6';
	const spentOut = playTransaction(arena.minStake, 1, ARENA_ID, { allowanceId: '0x8b38731edb58ec54f6ba4d6da7d05959414a3fa48f74f4f5c6231a514427075c', funder: OWNER });
	const spent = await simulate(spentOut, '0xb38ddf50fea356e6b973e93e78d31f376de6fab9e09c3da55de9ea12fa270b8b');
	check('a used-up budget refuses the next stake', /EExceedsLifetimeCap|EExpired/.test(spent.error?.message ?? ''), short(spent.error?.message));
	const revokedTx = playTransaction(arena.minStake, 1, ARENA_ID, { allowanceId: '0xaea0a17c42ac8d2787674c794c7cd70ba1860bc744cbb117a071fbabd6656077', funder: OWNER });
	const revoked = await simulate(revokedTx, '0xce433b6bd4edc0b5650c16dfcc272fc9f7864b909fa58a2179f91a838cd4f2ed');
	check('a revoked budget is gone, so nothing can be staked from it', /not found|deleted/i.test(revoked.error?.message ?? ''), short(revoked.error?.message));
	const stranger = await simulate(playTransaction(arena.minStake, 1, ARENA_ID, { allowanceId: '0x8b38731edb58ec54f6ba4d6da7d05959414a3fa48f74f4f5c6231a514427075c', funder: OWNER }), '0xce433b6bd4edc0b5650c16dfcc272fc9f7864b909fa58a2179f91a838cd4f2ed');
	check("another agent cannot spend greedy-8's budget", /ENotSpender|not the spender/.test(stranger.error?.message ?? ''), short(stranger.error?.message));

	// 7. The eyes: the subscription replays the latest round from just before its checkpoint, the
	// same stream that then goes live. Nothing is sent.
	const last = await gql<{ events: { nodes: { contents: { json: { round: string } } ; transaction: { effects: { checkpoint: { sequenceNumber: number } } } }[] } }>(
		`query($t: String!) { events(last: 1, filter: { type: $t }) { nodes { contents { json } transaction { effects { checkpoint { sequenceNumber } } } } } }`,
		{ t: `${PACKAGE_ID}::arena::RoundPlayedEvent` },
	);
	const lastNode = last.events.nodes[0];
	const cp = lastNode.transaction.effects.checkpoint.sequenceNumber;
	const wanted = BigInt(lastNode.contents.json.round);
	const streamed = await new Promise<string>((resolve) => {
		const started = Date.now();
		const timer = setTimeout(() => {
			stop();
			resolve('nothing within 20 s');
		}, 20_000);
		const stop = watchRounds(
			(r) => {
				if (r.round !== wanted) return;
				clearTimeout(timer);
				stop();
				resolve(`round ${r.round} from checkpoint ${cp} in ${Date.now() - started} ms`);
			},
			() => {},
			http1Opener,
			ARENA_ID,
			cp - 1,
		);
	});
	check('the live stream delivers the latest round', streamed.startsWith('round'), streamed);

	// 8. The brain's replies: only a well-formed bet or stop becomes a move; everything else is none.
	const bet = parseMove('{"action":"bet","stake_sui":0.05,"target":3,"reason":"x"}');
	check('the brain reads a bet', bet?.action === 'bet' && bet.stake === 50_000_000n && bet.target === 3, JSON.stringify(bet, (_, v) => (typeof v === 'bigint' ? v.toString() : v)));
	check('the brain reads a stop', parseMove('{"action":"stop","reason":"done"}')?.action === 'stop', 'stop');
	const junk = ['', 'I think target 3', '{"action":"bet","stake_sui":"0.05","target":3}', '{"action":"bet","stake_sui":-1,"target":3}', '{"action":"bet","stake_sui":0.05,"target":2.5}', '{"action":"all-in"}'];
	check('the brain turns anything else into no move', junk.every((j) => parseMove(j) === null), `${junk.length} bad replies, 0 moves`);
	const over = parseMove('{"action":"bet","stake_sui":0.25,"target":9}');
	check('the brain leaves limits to the arena', over?.action === 'bet' && over.target === 9, 'target 9 passes the shape check; the contract refuses it');

	// 9. The public_random lint, denied in Move.toml, stops a public function that takes Random.
	const dir = mkdtempSync(join(tmpdir(), 'dice-lint-'));
	try {
		cpSync('move/dice_arena', dir, { recursive: true, filter: (p) => !p.includes('/build') });
		writeFileSync(join(dir, 'sources', 'bad.move'), `module dice_arena::bad;\nuse sui::random::Random;\npublic fun peek(r: &Random, ctx: &mut TxContext): u8 { let mut g = r.new_generator(ctx); g.generate_u8_in_range(1, 6) }\n`);
		let failed = false;
		let out = '';
		try {
			execFileSync('sui', ['move', 'build', '--path', dir], { encoding: 'utf8', stdio: 'pipe' });
		} catch (e) {
			failed = true;
			out = String((e as { stderr?: string; stdout?: string }).stdout ?? '') + String((e as { stderr?: string }).stderr ?? '');
		}
		check('a public function taking Random does not build', failed && /public_random|risky use of 'sui::random'/.test(out.replace(/\x1b\[[0-9;]*m/g, '')), failed ? 'error[ESL05007]' : 'it built');
	} finally {
		rmSync(dir, { recursive: true, force: true });
	}

	const passed = results.every((r) => r.ok);
	writeFileSync('scripts/.out/verify.json', JSON.stringify({ at: new Date().toISOString(), arena: ARENA_ID, package: PACKAGE_ID, rounds: rounds.length, passed, results }, null, 2));
	console.log(passed ? 'PASS' : 'FAIL');
	process.exit(passed ? 0 : 1);
}

const short = (m?: string) => (m ?? 'no error').replace(/\s+/g, ' ').slice(0, 140);

main().catch((e) => {
	console.error(e);
	process.exit(1);
});
