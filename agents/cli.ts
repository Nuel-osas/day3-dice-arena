// The agent harness. One command per step of the class:
//   pnpm agents new 5            five agent keys (and a house key), saved to agents/.keys.json
//   pnpm agents fund 1           send each agent 1 SUI from your Sui CLI's active address
//   pnpm agents house-fund 6     send the house key 6 SUI the same way
//   pnpm agents open 5           the house opens an arena with a 5 SUI bankroll
//   pnpm agents play 10          every agent plays up to 10 rounds with its strategy, all at once
//   pnpm agents status           the arena, each agent's balance, and the leaderboard from events
//   pnpm agents player browser 0.3   a named extra key (the e2e test wallet), funded with 0.3 SUI
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import type { Ed25519Keypair } from '@mysten/sui/keypairs/ed25519';
import { coinWithBalance, Transaction } from '@mysten/sui/transactions';
import { client, fetchRounds, leaderboard, readArena, RoundEventBcs, suiBalance } from '../src/lib/chain';
import { ARENA_ID, EXPLORER, PACKAGE_ID, ROUND_EVENT } from '../src/lib/config';
import { playTransaction, sui, toMist } from '../src/lib/game';
import { createAgents, loadAgents, loadHouse, loadPlayer, type Agent } from './keys';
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

async function cmdNew(n: number) {
	const { house, added } = createAgents(n, SAMPLE_ORDER);
	console.log(`house       ${house.toSuiAddress()}`);
	for (const a of added) console.log(`${a.name.padEnd(14)}${a.address}  ${STRATEGIES[a.strategy].describe}`);
	console.log('Keys saved to agents/.keys.json (gitignored).');
}

async function cmdFund(amountSui: number, who: 'agents' | 'house') {
	const from = execFileSync('sui', ['client', 'active-address'], { encoding: 'utf8' }).trim();
	const env = execFileSync('sui', ['client', 'active-env'], { encoding: 'utf8' }).trim();
	if (env !== 'testnet') throw new Error(`The Sui CLI is on ${env}; this class runs on testnet`);
	const targets = who === 'house' ? [{ name: 'house', address: loadHouse()!.toSuiAddress() }] : loadAgents();
	console.log(`Funding from ${from} on ${env}, ${amountSui} SUI each`);
	for (const t of targets) console.log(`${t.name.padEnd(14)}${short(t.address)}  ${cliSend(t.address, toMist(amountSui))}`);
}

async function cmdPlayer(name: string, amountSui: number) {
	const { keypair, created } = loadPlayer(name);
	const address = keypair.toSuiAddress();
	console.log(`${name.padEnd(14)}${address}${created ? '  (new)' : ''}`);
	if (amountSui > 0) console.log(`funded ${amountSui} SUI  ${cliSend(address, toMist(amountSui))}`);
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

async function playOne(agent: Agent, history: Past[]) {
	const strategy = STRATEGIES[agent.strategy];
	const [arena, balance] = await Promise.all([readArena(), suiBalance(agent.address)]);
	const bet = strategy.decide({ arena, balance, history });
	if (!bet) return null;
	const t = await run(playTransaction(bet.stake, bet.target), agent.keypair);
	const ev = t.events?.find((e) => e.eventType === ROUND_EVENT);
	if (!ev) throw new Error(`no round event in ${t.digest}`);
	const r = RoundEventBcs.parse(ev.bcs);
	const g = t.effects!.gasUsed;
	const gas = BigInt(g.computationCost) + BigInt(g.storageCost) - BigInt(g.storageRebate);
	return { digest: t.digest, stake: BigInt(r.stake), target: r.target, roll: r.roll, won: r.won, payout: BigInt(r.payout), round: BigInt(r.round), gas, computation: BigInt(g.computationCost), storage: BigInt(g.storageCost) };
}

async function cmdPlay(rounds: number) {
	if (!ARENA_ID) throw new Error('Set ARENA_ID in src/lib/config.ts first');
	const agents = loadAgents();
	const log: Record<string, unknown>[] = [];
	await Promise.all(
		agents.map(async (agent) => {
			const history: Past[] = [];
			for (let i = 0; i < rounds; i++) {
				try {
					const r = await playOne(agent, history);
					if (!r) {
						console.log(`${agent.name.padEnd(14)}stops: its strategy returned no bet`);
						break;
					}
					history.push(r);
					log.push({ agent: agent.name, strategy: agent.strategy, address: agent.address, ...r, stake: r.stake.toString(), payout: r.payout.toString(), round: r.round.toString(), gas: r.gas.toString(), computation: r.computation.toString(), storage: r.storage.toString() });
					console.log(`${agent.name.padEnd(14)}round ${String(r.round).padStart(4)}  stake ${sui(r.stake)}  target ${r.target}  roll ${r.roll}  ${r.won ? `WIN  +${sui(r.payout - r.stake)}` : 'loss'}  ${r.digest}`);
				} catch (e) {
					console.log(`${agent.name.padEnd(14)}error: ${e instanceof Error ? e.message : String(e)}`);
					break;
				}
			}
		}),
	);
	mkdirSync('scripts/.out', { recursive: true });
	const file = `scripts/.out/agents-run-${Date.now()}.json`;
	writeFileSync(file, JSON.stringify(log, null, 2));
	console.log(`${log.length} rounds played; log in ${file}`);
}

async function cmdStatus() {
	if (!ARENA_ID) throw new Error('Set ARENA_ID in src/lib/config.ts first');
	const arena = await readArena();
	console.log(`arena ${ARENA_ID} ${arena.open ? 'open' : 'paused'}  bankroll ${sui(arena.bankroll)}  rounds ${arena.rounds}  staked ${sui(arena.totalStaked)}  paid ${sui(arena.totalPaid)}`);
	const agents = loadAgents();
	const names = new Map(agents.map((a) => [a.address, a.name]));
	for (const a of agents) console.log(`${a.name.padEnd(14)}${short(a.address)}  balance ${sui(await suiBalance(a.address))}`);
	const { rounds } = await fetchRounds();
	console.log(`leaderboard from ${rounds.length} round events:`);
	leaderboard(rounds).forEach((s, i) => console.log(`${String(i + 1).padStart(2)}. ${(names.get(s.player) ?? short(s.player)).padEnd(14)} rounds ${String(s.rounds).padStart(3)}  wins ${String(s.wins).padStart(3)}  net ${sui(s.net)}`));
	console.log(`${EXPLORER}/object/${ARENA_ID}`);
}

const [cmd, ...args] = process.argv.slice(2);
const num = (i: number, d?: number) => (args[i] === undefined ? d : Number(args[i]));
const commands: Record<string, () => Promise<void>> = {
	new: () => cmdNew(num(0, 5)!),
	fund: () => cmdFund(num(0, 1)!, 'agents'),
	'house-fund': () => cmdFund(num(0, 6)!, 'house'),
	open: () => cmdOpen(num(0, 5)!, num(1), num(2), num(3)),
	play: () => cmdPlay(num(0, 10)!),
	player: () => cmdPlayer(args[0] ?? 'browser', num(1, 0)!),
	status: cmdStatus,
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
