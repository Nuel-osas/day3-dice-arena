// Dice Arena in a real browser, on Sui testnet, with one real round.
//
// A test wallet is injected over Wallet Standard (the way Slush registers). When the app asks it to
// sign, the page hands the transaction to this script, which signs it here in Node with the
// "browser" player key from agents/.keys.json; the key never enters the page. So the round is real:
// the app builds it, simulates it, the wallet signs, the app executes it on testnet and reads the roll.
//
// Checked:
//   1. Stats on the page match the arena read from chain: bankroll and rounds.
//   2. The leaderboard's leader and net match the leaderboard rebuilt here from events.
//   3. The last roll on the page is the newest round event.
//   4. Connect, pick target 1, stake 0.01, roll: a real transaction, and the page's result matches
//      the RoundPlayedEvent read back from chain (player, roll, won).
//   5. The new round reaches the leaderboard with a "you" tag, and the round count goes up by one.
//   6. A stake above the arena maximum disables the roll button.
//   7. No sideways scroll at phone width.
//
// Usage: pnpm agents player browser 0.3 (once), then pnpm e2e  (APP_URL=https://day3-dice-arena.vercel.app pnpm e2e)
import { mkdirSync, writeFileSync } from 'node:fs';
import { Transaction } from '@mysten/sui/transactions';
import { toBase64 } from '@mysten/sui/utils';
import puppeteer from 'puppeteer-core';
import { loadPlayer } from '../agents/keys';
import { client, fetchRounds, leaderboard, readArena, RoundEventBcs, suiBalance } from '../src/lib/chain';
import { ROUND_EVENT } from '../src/lib/config';
import { sui } from '../src/lib/game';
import { label } from '../src/lib/labels';

const APP = process.env.APP_URL ?? 'http://localhost:5296';
const SHOTS = new URL('./.shots/', import.meta.url).pathname;
mkdirSync(SHOTS, { recursive: true });

let failed = 0;
const results: Record<string, unknown> = { app: APP, at: new Date().toISOString() };
const check = (ok: boolean, name: string, detail = '') => {
	console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  ${detail}` : ''}`);
	if (!ok) failed++;
	results[name] = { ok, detail };
};

const { keypair, created } = loadPlayer('browser');
const ME = keypair.toSuiAddress();
if (created || (await suiBalance(ME)) < 50_000_000n) throw new Error(`Fund the browser player first: pnpm agents player browser 0.3 (${ME})`);

// Sign in Node, never in the page.
const signed: string[] = [];
async function sign(json: string) {
	const tx = Transaction.from(json);
	tx.setSenderIfNotSet(ME);
	const bytes = await tx.build({ client });
	const { signature } = await keypair.signTransaction(bytes);
	signed.push(signature);
	return { bytes: toBase64(bytes), signature };
}

function inject(address: string) {
	const icon = 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAxIDEiLz4=';
	const w = window as unknown as { __sign: (json: string) => Promise<{ bytes: string; signature: string }> };
	const account = { address, publicKey: new Uint8Array(32), chains: ['sui:testnet'], features: ['sui:signTransaction'] };
	const wallet = {
		version: '1.0.0', name: 'Test Wallet', icon, chains: ['sui:testnet'], accounts: [account],
		features: {
			'standard:connect': { version: '1.0.0', connect: async () => ({ accounts: [account] }) },
			'standard:events': { version: '1.0.0', on: () => () => {} },
			'sui:signTransaction': {
				version: '2.0.0',
				signTransaction: async ({ transaction }: { transaction: { toJSON: () => Promise<string> } }) => w.__sign(await transaction.toJSON()),
			},
		},
	};
	const register = (api: { register: (x: unknown) => void }) => api.register(wallet);
	window.addEventListener('wallet-standard:app-ready', ((e: CustomEvent) => register(e.detail)) as EventListener);
	window.dispatchEvent(new CustomEvent('wallet-standard:register-wallet', { detail: register }));
}

const browser = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true });
const page = await browser.newPage();
await page.setViewport({ width: 1440, height: 1200 });
page.on('pageerror', (e) => console.log('  [pageerror]', String(e).slice(0, 300)));
await page.exposeFunction('__sign', sign);
await page.evaluateOnNewDocument('globalThis.__name = (f) => f;');
await page.evaluateOnNewDocument(inject, ME);

const text = (sel: string) => page.$eval(sel, (e) => (e as HTMLElement).innerText).catch(() => '');
const waitText = (sel: string, re: RegExp, timeout = 60_000) =>
	page.waitForFunction((sel, src) => [...document.querySelectorAll(sel)].some((e) => new RegExp(src).test((e as HTMLElement).innerText)), { timeout, polling: 500 }, sel, re.source);
const clickText = async (label: string) => {
	const ok = await page.evaluate((label) => {
		const b = [...document.querySelectorAll<HTMLButtonElement>('button')].find((x) => (x.textContent ?? '').trim().startsWith(label) && !x.disabled);
		b?.click();
		return !!b;
	}, label);
	if (!ok) throw new Error(`No enabled button "${label}"`);
};

try {
	await page.goto(APP, { waitUntil: 'domcontentloaded', timeout: 120_000 });
	await waitText('[data-testid=rounds]', /\d/);

	// 1-3. The page against chain. Read chain after the page so the page is never ahead.
	await new Promise((r) => setTimeout(r, 5000));
	const [arena, { rounds }] = await Promise.all([readArena(), fetchRounds()]);
	const pageRounds = (await text('[data-testid=rounds]')).match(/\d+/)?.[0];
	const pageBankroll = (await text('[data-testid=bankroll]')).match(/[\d.]+ SUI/)?.[0];
	check(pageRounds === arena.rounds.toString() && pageBankroll === `${sui(arena.bankroll)} SUI`, 'Stats match the arena on chain', `rounds ${pageRounds}, bankroll ${pageBankroll}`);

	const board = leaderboard(rounds);
	const firstRow = await page.$eval('[data-testid=leaderboard] tbody tr', (tr) => (tr as HTMLElement).innerText).catch(() => '');
	check(firstRow.includes(label(board[0].player)) && firstRow.includes(sui(board[0].net)), 'Leaderboard leader and net match events', firstRow.replace(/\s+/g, ' '));

	const newest = rounds[rounds.length - 1];
	check((await text('[data-testid=last-roll]')).includes(newest.digest), 'Last roll is the newest round event', newest.digest);
	await page.screenshot({ path: `${SHOTS}desktop.png`, fullPage: true });

	// 4. A real round from the page.
	await clickText('Connect Test Wallet');
	await page.waitForSelector('[data-testid=connected]', { timeout: 30_000 });
	await page.click('[data-testid=target-1]');
	await page.$eval('[data-testid=stake]', (el) => {
		const input = el as HTMLInputElement;
		Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, '0.01');
		input.dispatchEvent(new Event('input', { bubbles: true }));
	});
	await clickText('Roll the die');
	await page.waitForSelector('[data-testid=result], [data-testid=error]', { timeout: 90_000 });
	const err = await text('[data-testid=error]');
	if (err) throw new Error(`The app showed an error: ${err}`);
	const digest = await text('[data-testid=result-digest]');
	const resultText = await text('[data-testid=result]');
	const done = await client.core.waitForTransaction({ digest, include: { events: true } });
	const ev = (done.Transaction ?? done.FailedTransaction)?.events?.find((e) => e.eventType === ROUND_EVENT);
	const r = ev ? RoundEventBcs.parse(ev.bcs) : null;
	check(
		!!r && r.player === ME && resultText.includes(`Rolled ${r.roll}`) && resultText.includes(r.won ? 'You won' : 'You lost') && signed.length === 1,
		'A real round from the page: the result matches the event on chain',
		r ? `${digest} roll ${r.roll} ${r.won ? 'win' : 'loss'}` : digest,
	);
	results.round = r ? { digest, roll: r.roll, won: r.won, stake: r.stake, payout: r.payout, round: r.round, player: ME } : { digest };
	await page.screenshot({ path: `${SHOTS}after-round.png`, fullPage: true });

	// 5. The round reaches the leaderboard and the counter.
	await waitText('[data-testid=leaderboard] tr.me', /you/, 30_000).catch(() => null);
	const meRow = await page.$eval('[data-testid=leaderboard] tr.me', (tr) => (tr as HTMLElement).innerText).catch(() => '');
	const roundsAfter = (await text('[data-testid=rounds]')).match(/\d+/)?.[0];
	check(meRow.includes('browser-e2e') && Number(roundsAfter) >= Number(r?.round ?? 0n), 'The round reaches the leaderboard and the counter', `${meRow.replace(/\s+/g, ' ')} · rounds ${roundsAfter}`);

	// 6. Out of limits.
	await page.$eval('[data-testid=stake]', (el) => {
		const input = el as HTMLInputElement;
		Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, '5');
		input.dispatchEvent(new Event('input', { bubbles: true }));
	});
	check(await page.$eval('[data-testid=roll]', (b) => (b as HTMLButtonElement).disabled), 'A stake above the maximum disables Roll');

	// 7. Phone width.
	await page.setViewport({ width: 390, height: 844 });
	await page.reload({ waitUntil: 'domcontentloaded' });
	await waitText('[data-testid=rounds]', /\d/);
	await new Promise((r) => setTimeout(r, 2500));
	const sw = await page.evaluate(() => document.documentElement.scrollWidth);
	check(sw <= 390, 'No sideways scroll at phone width', `scrollWidth ${sw}`);
	await page.screenshot({ path: `${SHOTS}phone.png`, fullPage: true });
} catch (e) {
	failed++;
	console.log('FAIL ', e instanceof Error ? e.message : e);
} finally {
	await browser.close();
}

mkdirSync('scripts/.out', { recursive: true });
writeFileSync('scripts/.out/e2e.json', JSON.stringify(results, (_, v) => (typeof v === 'bigint' ? v.toString() : v), 2));
console.log(failed ? `FAIL (${failed})` : 'PASS');
process.exit(failed ? 1 : 0);
