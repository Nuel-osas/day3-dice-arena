// Agent keys live in agents/.keys.json on the machine that runs them. The file is gitignored and
// never uploaded; nothing here prints a secret key, only addresses.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Ed25519Keypair } from '@mysten/sui/keypairs/ed25519';

export const KEYS_FILE = join(dirname(fileURLToPath(import.meta.url)), '.keys.json');

type Budget = { allowanceId: string; capId: string };
type Stored = { name: string; strategy: string; secretKey: string; budget?: Budget };
type File = { house?: { secretKey: string }; owner?: { secretKey: string }; agents: Stored[]; players?: Record<string, string> };

export type Agent = { name: string; strategy: string; keypair: Ed25519Keypair; address: string; budget?: Budget };

const read = (): File => (existsSync(KEYS_FILE) ? (JSON.parse(readFileSync(KEYS_FILE, 'utf8')) as File) : { agents: [] });
const write = (f: File) => writeFileSync(KEYS_FILE, JSON.stringify(f, null, 2) + '\n', { mode: 0o600 });

export function loadAgents(): Agent[] {
	return read().agents.map((a) => {
		const keypair = Ed25519Keypair.fromSecretKey(a.secretKey);
		return { name: a.name, strategy: a.strategy, keypair, address: keypair.toSuiAddress(), budget: a.budget };
	});
}

/** The owner: the human whose money the agents spend through allowances. Created on first use. */
export function loadOwner(): { keypair: Ed25519Keypair; created: boolean } {
	const f = read();
	let created = false;
	if (!f.owner) {
		f.owner = { secretKey: Ed25519Keypair.generate().getSecretKey() };
		write(f);
		created = true;
	}
	return { keypair: Ed25519Keypair.fromSecretKey(f.owner.secretKey), created };
}

/** Records (or clears) the allowance an agent stakes from. */
export function setBudget(name: string, budget: Budget | null) {
	const f = read();
	const a = f.agents.find((x) => x.name === name);
	if (!a) throw new Error(`No agent called ${name}`);
	if (budget) a.budget = budget;
	else delete a.budget;
	write(f);
}

export function loadHouse(): Ed25519Keypair | null {
	const h = read().house;
	return h ? Ed25519Keypair.fromSecretKey(h.secretKey) : null;
}

/** Adds `count` new agents, cycling through the given strategies, and a house key if there is none. */
export function createAgents(count: number, strategies: string[]): { house: Ed25519Keypair; added: Agent[] } {
	const f = read();
	if (!f.house) f.house = { secretKey: Ed25519Keypair.generate().getSecretKey() };
	const added: Agent[] = [];
	for (let i = 0; i < count; i++) {
		const strategy = strategies[i % strategies.length];
		const keypair = Ed25519Keypair.generate();
		const name = `${strategy}-${f.agents.length + i + 1}`;
		added.push({ name, strategy, keypair, address: keypair.toSuiAddress() });
	}
	f.agents.push(...added.map((a) => ({ name: a.name, strategy: a.strategy, secretKey: a.keypair.getSecretKey() })));
	write(f);
	return { house: Ed25519Keypair.fromSecretKey(f.house.secretKey), added };
}

/** Gives an existing agent another strategy, coded or plain English. Its key and address stay. */
export function setStrategy(name: string, strategy: string): Agent {
	const f = read();
	const a = f.agents.find((x) => x.name === name);
	if (!a) throw new Error(`No agent called ${name}`);
	a.strategy = strategy;
	write(f);
	const keypair = Ed25519Keypair.fromSecretKey(a.secretKey);
	return { name: a.name, strategy, keypair, address: keypair.toSuiAddress() };
}

/** A named extra player, such as the browser test wallet. Created on first use. */
export function loadPlayer(name: string): { keypair: Ed25519Keypair; created: boolean } {
	const f = read();
	f.players ??= {};
	let created = false;
	if (!f.players[name]) {
		f.players[name] = Ed25519Keypair.generate().getSecretKey();
		write(f);
		created = true;
	}
	return { keypair: Ed25519Keypair.fromSecretKey(f.players[name]), created };
}
