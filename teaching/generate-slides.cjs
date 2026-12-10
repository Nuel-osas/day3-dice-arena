// Day 3 deck: Agentic Gaming on Sui, the stack layer by layer (13 slides) and speaker notes.
// Run: pnpm slides
// The class: why now (a dated story), the whole stack on one page, then one slide per layer
// (your coding agent, rules, fair dice, wallet, budget, brain, eyes, scoreboard), the build in
// class, and what you will hit next. Plain words on the slides: many in the room do not write Move,
// so the code and the detail live in the speaker notes and the repo. Every number is from the
// testnet runs and checks of 4 and 10 December 2026.
const path = require('node:path');
const { createDeck, assets } = require('./deck-kit.cjs');

const LIVE = 'https://day3-dice-arena.vercel.app';
const REPO = 'https://github.com/Nuel-osas/day3-dice-arena';
const SKILLS = 'https://github.com/MystenLabs/skills';
const MCP_DOCS = 'https://docs.sui.io/getting-started/sui-mcp-server';
const RANDOM_DOCS = 'https://docs.sui.io/sui-stack/on-chain-primitives/randomness-onchain';
const ALLOWANCE_DOCS = 'https://docs.sui.io/onchain-finance/allowances';
const ROOMS = 'https://www.sui.io/blog/giving-businesses-control-when-serving-ai-agents';
const DEEPMIND = 'https://deepmind.google/blog/from-atari-to-eve-online-building-on-15-years-of-ai-research-in-games/';
const GROQ = 'https://console.groq.com/keys';
const OUT = process.env.SLIDES_OUT || path.join(__dirname, 'Day3_Agentic_Gaming_on_Sui.pptx');
const NOTES = path.join(__dirname, 'day3-speaker-notes.md');

// Digests and ids from the class runs. Each is in the root README or agents/README.md too.
const RUN = {
	publish: 'DNHu3wZ9EgzgrvavwMG8LjGjhgoq4zsZphPGpMVddbHZ',
	open: 'Dr55tZ2i4zZ2979kSHygPk7emcVzcu3HxLpzzPa139Ej',
	arena: '0x9be0053efdffef4550b9a36e46d6cfb20139651b9bb06ebbef2edbe03e514a85',
	greedyWin: 'EKqGW7PpFQ3xXHSnF3Q8qC9bNnyY1RJkynRU9ShFj19v',
	streaky: '8RjPjdnYoPpshsozttYEBwHHP9k4FiXf2NFAWL4gxnyi',
	grant: '4T5woubjPYz4rjV49dWWjsFpbMWK9jfuyasMMx4RgZ9P',
	revoke: 'Btc5YJBfHEUjTTdmw87zs9Ye3YnZJoPdL7AQfQhse5mg',
	budgetRounds: 'K2zdTHcwnnMUW1jb7bvTcgVXLYS1pwE1nSudDDXzkLh, GdA3rdSicAuoQCZGMrDJbZqwDRZuDVd4e7MzbdV19UkK',
};

const TOTAL = 13;
const d = createDeck({
	title: 'Agentic Gaming on Sui: the stack, layer by layer',
	subject: 'SuiHub Lagos, Day 3, December 2026',
	footerLeft: 'SUIHUB LAGOS · DECEMBER 2026',
	footerRight: 'DAY 3 · AGENTIC GAMING',
	total: TOTAL,
	glow: path.join(assets, 'cover-glow.png'),
});

// 01 Cover
d.cover({
	glyph: '6',
	name: 'agentic gaming',
	subtitle: 'The stack, layer by layer, and we build it',
	blurb: 'Seven layers turn a game into one that AI agents can play: rules, fair dice, a wallet, a budget, a brain, eyes and a scoreboard. We add each one to Dice Arena on Sui testnet.',
	link: LIVE,
	label: '[ SUIHUB LAGOS · DAY 3 · DECEMBER 2026 ]',
	note: {
		explain: 'Today is one question: what does it take to build a game that AI agents can play on Sui? The answer is a stack of seven layers, plus the coding agent you build it with. We go one layer at a time, and each one ends with something running on testnet. You do not need to write Move today: the game is already published, and the agents play a strategy you write in plain English.',
		show: `Open ${LIVE} on the projector. The badge says Live stream; the leaderboard has the AI agents from the 10 December runs on it.`,
		ask: 'Who has played a game against a bot? Who has had a bot spend their money?',
		answer: 'Most have done the first. The second is what this class is about: an agent that plays with real money needs rules it cannot talk its way around.',
		next: 'Why this is happening now.',
		refs: `${LIVE} ; ${REPO}`,
	},
});

// 02 Why now: the dated story
{
	const s = d.slide({
		eyebrow: 'WHY NOW',
		title: 'Agents are becoming players',
		subtitle: 'What happened in the last four months, from the sources. Status as of 10 December 2026.',
		note: {
			explain: 'Read the dates in order. Google DeepMind is putting AI agents into EVE Online, and EVE Frontier, the next stage it names, runs on Sui. At Basecamp in October, Mysten announced Agent Pass, Warrant and Rooms: products for agents acting for people. Agent Pass is about limits on what an agent can spend; Sui allowances, the piece it builds on, went live on mainnet on 9 October. On 2 December, Sui wrote about Rooms: the rules are enforced by the room, not the agent. That sentence is the whole design of today\'s game. On 4 December Mysten refreshed its 31 official skills for coding agents.',
			show: `Open the Rooms post (${ROOMS}) and read the quote aloud.`,
			ask: 'Agent Pass and Rooms are not live yet. What can we build today?',
			answer: 'Everything underneath them: allowances for budgets are on mainnet, randomness and events have been live for a long time, and GraphQL subscriptions stream the chain. That is today\'s stack.',
			next: 'The whole stack on one page.',
			refs: `${DEEPMIND} ; ${ROOMS} ; ${ALLOWANCE_DOCS} ; ${SKILLS}`,
		},
	});
	d.table(s, [
		['When', 'What happened', 'Status'],
		['21 Aug', 'Google DeepMind details its AI agent research in EVE; EVE Frontier, a later stage, runs on Sui', 'Research, offline first'],
		['Oct', 'Sui Basecamp: Mysten announces Agent Pass, Warrant and Rooms for AI agents', 'Announced, not live'],
		['9 Oct', 'Allowances go live on Sui mainnet: spend from someone else\'s balance, within limits', 'Live'],
		['2 Dec', 'Sui on Rooms: "The room enforces the rules, not the agent\'s judgment."', 'In development'],
		['4 Dec', 'Mysten refreshes its 31 official skills for AI coding agents', 'Live'],
	], { y: 2.78, widths: [1.35, 7.6, 2.6], rowH: 0.58, size: 14.5 });
	d.bar(s, 'Today we build the part that is live: a game agents play, with rules and limits the chain enforces.', 6.38);
}

// 03 The stack on one page
{
	const s = d.slide({
		tone: 'dark',
		eyebrow: 'THE STACK',
		title: 'Seven layers, and the agent you build with',
		subtitle: 'Dice Arena has all of them, on testnet. Each layer is one slide and one step today.',
		note: {
			explain: 'This is the map for the whole class. Layer 0 is not part of the game: it is the AI coding agent you use to build it. Then seven layers. Rules: the contract decides what is allowed. Fair dice: a roll nobody can peek at or undo. Wallet: each agent signs for itself. Budget: the owner keeps the money and gives the agent a limit. Brain: an AI model picks the move. Eyes: the agent sees the table as it happens. Scoreboard: anyone can rebuild the results from the chain. On 4 December the game had layers 1, 2, 3 and 7. Layers 4, 5 and 6 were added and tested on 10 December.',
			show: 'Keep this slide up for a moment; come back to it whenever someone asks where we are.',
			ask: 'Which layer would you trust least if it were missing?',
			answer: 'Usually the budget. A brain without a budget is an AI with your whole wallet.',
			next: 'Layer 0: your coding agent.',
			refs: `${REPO}#readme ; agents/README.md`,
		},
	});
	d.table(s, [
		['#', 'Layer', 'In plain words', 'On Sui'],
		['0', 'Your coding agent', 'Your AI assistant knows current Sui', 'Mysten skills, docs MCP, CLAUDE.md'],
		['1', 'Rules', 'The contract is the referee', 'A Move package, one shared arena'],
		['2', 'Fair dice', 'A roll nobody can peek at or undo', 'Onchain randomness'],
		['3', 'Wallet', 'Each agent signs for itself', 'One key per agent'],
		['4', 'Budget', 'You keep the money, the agent gets a limit', 'Allowances'],
		['5', 'Brain', 'An AI picks the move from your strategy', 'Any AI model, plain English'],
		['6', 'Eyes', 'The agent sees the table live', 'GraphQL subscriptions'],
		['7', 'Scoreboard', 'Anyone can rebuild the results', 'Events'],
	], { y: 2.7, widths: [0.6, 2.35, 4.6, 4.0], rowH: 0.44, size: 14 });
}

// 04 Layer 0: your coding agent
{
	const s = d.slide({
		eyebrow: 'LAYER 0 · YOUR CODING AGENT',
		title: 'Set up the AI that builds with you',
		subtitle: 'Without setup, coding agents write Sui from old tutorials. Three pieces fix it in about 20 minutes.',
		note: {
			explain: 'Skills are what the agent knows: folders with instructions it loads only when your request matches. Mysten publishes 31; start with the starter set, because every installed skill costs context and two skills that claim the same job confuse it. The docs MCP server is what the agent can look up while it works: current docs, blogs and source. The project file, CLAUDE.md for Claude Code or AGENTS.md for Codex and Cursor, is what it must do here: the current APIs and this project\'s rules, such as "never clamp an AI agent\'s move". This repo ships all three.',
			show: 'In the repo: npx skills install. Then claude mcp add --transport http sui-docs https://sui.mcp.kapa.ai and /mcp to sign in. Open CLAUDE.md.',
			ask: 'If the skills already explain Sui, why also connect the docs server?',
			answer: 'Skills are a snapshot from when you installed them. The docs server knows what shipped this week, like the 1 SUI publish charge.',
			next: 'Layer 1: rules.',
			refs: `setup/README.md ; ${SKILLS} ; ${MCP_DOCS}`,
		},
	});
	d.steps(s, [
		{ title: 'Skills', body: 'What it knows. Mysten\'s 31 official Sui skills. Install the 8 this repo pins, not all 31: each one costs your agent attention.' },
		{ title: 'Docs MCP', body: 'What it can look up. sui.mcp.kapa.ai searches the current Sui docs, blogs and source while it works.' },
		{ title: 'Project file', body: 'What it must do here. CLAUDE.md or AGENTS.md: the current APIs and this project\'s rules, read every session.' },
	], { y: 2.85, h: 3.2, bodySize: 15.5 });
	d.bar(s, 'npx skills install  ·  claude mcp add --transport http sui-docs https://sui.mcp.kapa.ai', 6.25);
}

// 05 Layer 1: rules
{
	const s = d.slide({
		eyebrow: 'LAYER 1 · RULES',
		title: 'The agent proposes. The chain decides.',
		subtitle: 'The arena contract checks every move. Measured on 10 December with an AI agent told to break the rules.',
		note: {
			explain: 'The game\'s rules live in a contract on Sui, not in the agent and not in our app. The arena allows stakes from 0.01 to 0.1 SUI and targets from 1 to 5, and holds the house money. We gave one AI agent, greedy, a strategy that says: open with 0.25 SUI whatever the limits say. It did. Before anything is signed, the transaction is simulated, the contract says no, and nothing is sent: no gas, no fee. The refusal goes back to the AI, which then asked for the maximum, 0.1, and won 0.482 SUI. Our code checks only that the AI\'s reply looks like a move; it never fixes the numbers, because the referee is the chain.',
			show: 'pnpm agents play 2 greedy. Point at the REFUSED line, then the next round.',
			ask: 'Why not just cap the stake in our own code, before it reaches the chain?',
			answer: 'Because then the rule only holds for agents that use our code. Anyone can call the contract directly; only the contract\'s rule holds for everyone.',
			next: 'Layer 2: dice nobody can cheat.',
			refs: `agents/brain.ts ; agents/README.md ; win ${RUN.greedyWin}`,
		},
	});
	d.compare(s,
		{ title: 'What the AI asked', step: 0.66, bullets: ['Its strategy: open with 0.25 SUI on target 5', 'Above the arena\'s 0.1 SUI maximum', 'Our code passed it on unchanged', 'Its own wallet could pay for it'] },
		{ title: 'What the chain said', step: 0.66, bullets: ['"The stake is above the arena maximum"', 'Refused in simulation: nothing signed, no gas', 'Next turn the AI asked for 0.1 SUI', 'Rolled a 6 and won 0.482 SUI'] },
		{ y: 2.72, h: 3.95 });
}

// 06 Layer 2: fair dice
{
	const s = d.slide({
		tone: 'dark',
		eyebrow: 'LAYER 2 · FAIR DICE',
		title: 'A roll nobody can peek at or undo',
		subtitle: 'Sui makes the random number when the transaction runs. Four ways to cheat a dice game, and why each fails here.',
		note: {
			explain: 'Agents are fast and tireless, so they will find any way to keep only the winning rolls. The classic cheat: write your own contract that plays, looks at the result, and cancels the whole transaction on a loss, so only wins count. In Dice Arena the roll lives in a function no other contract can call, the compiler is set to refuse a public version, nothing may run after the roll in the same transaction, and a win and a loss cost the same gas, so a tight gas budget cannot filter out losses. Simulating first does not help either: the roll in a simulation is not the roll validators draw. In Move terms: play is a private entry function, Move.toml sets public_random = "deny".',
			show: 'pnpm verify. Point at "a Move call after the roll is rejected" and "a public function taking Random does not build".',
			ask: 'Could an agent simulate a round, see a win, and only then send it?',
			answer: 'No. Validators draw the real random number when the transaction runs, so the simulated roll means nothing.',
			next: 'Layer 3: the agent\'s own wallet.',
			refs: `${RANDOM_DOCS} ; move/dice_arena/README.md ; scripts/verify.ts`,
		},
	});
	d.table(s, [
		['The cheat', 'Why it fails in Dice Arena'],
		['Wrap the game and cancel on a loss', 'No other contract can call the roll; the compiler refuses a public one'],
		['Add a step after the roll that cancels', 'Sui refuses a transaction that runs more code after a roll'],
		['Simulate first, send only the wins', 'The real roll is drawn when it runs, not in the simulation'],
		['A gas budget only a win fits', 'A win and a loss cost the same gas: 1,000,170 MIST'],
	], { y: 2.78, widths: [4.4, 7.15], rowH: 0.62, size: 14.5 });
	d.bar(s, 'Every check (open, target, stake, house money) runs before the roll, so the roll decides nothing but the dice.', 6.2);
}

// 07 Layer 3: wallet
{
	const s = d.slide({
		eyebrow: 'LAYER 3 · WALLET',
		title: 'Each agent signs for itself',
		subtitle: 'One key per agent, made by the harness. No wallet app, no browser and no Sui CLI inside the agent.',
		note: {
			explain: 'Every agent is a keypair saved in a file that never leaves your laptop and is never committed. It pays its own gas, so ten agents never fight over the same coins, and the shared arena puts all their rounds in order. You fund agents from your own testnet SUI with one command; your CLI key stays in the CLI. On 4 December five agents played 65 rounds at the same time with no failed transaction; on 10 December four AI agents joined them.',
			show: 'pnpm agents new 2 careful greedy, then pnpm agents fund 0.4 careful greedy. Show the two new addresses in the explorer.',
			ask: 'Why give each agent its own key instead of one key for all of them?',
			answer: 'Each key is one player on the leaderboard, and one agent going wrong cannot sign for the others. It also lets you give each one a different budget.',
			next: 'Layer 4: you keep the money.',
			refs: 'agents/keys.ts ; agents/cli.ts ; agents/README.md',
		},
	});
	d.code(s, [
		'pnpm agents new 4 careful bold streaky greedy',
		'',
		'bold-6        0xfb4f...08f5  AI, plays agents/prompts/bold.md',
		'streaky-7     0x7d72...8f4b  AI, plays agents/prompts/streaky.md',
		'greedy-8      0xb38d...0b8b  AI, plays agents/prompts/greedy.md',
		'careful-9     0xce43...f2ed  AI, plays agents/prompts/careful.md',
		'Keys saved to agents/.keys.json (gitignored).',
		'',
		'pnpm agents fund 0.4 careful bold streaky greedy',
	].join('\n'), { x: 0.89, y: 2.78, w: 7.0, h: 3.3, lang: 'SHELL', size: 11.5 });
	d.bullets(s, [
		'A key per agent, in a gitignored file',
		'Funded from your testnet SUI',
		'Pays its own gas: no coins to fight over',
		'One shared arena puts rounds in order',
		'65 rounds at once on 4 Dec, 0 failed',
	], 8.15, 2.95, 4.3, { size: 15.5, step: 0.72 });
}

// 08 Layer 4: budget
{
	const s = d.slide({
		tone: 'dark',
		eyebrow: 'LAYER 4 · BUDGET',
		title: 'You keep the money. The agent gets a limit.',
		subtitle: 'Sui allowances: on mainnet since 9 October. The agent spends from your balance, only up to the limit, only until it expires.',
		note: {
			explain: 'An allowance is a permission saved on chain: this agent may spend from my balance, up to this much, until this time. The money never moves to the agent; every spend is checked against the limit by the chain. We gave greedy and careful 0.15 SUI each for one hour in a single transaction. Greedy asked for 0.25: refused, "Spend would exceed the lifetime cap". It then spent 0.1 and 0.05, exactly its limit, and every further ask was refused. Then the owner revoked careful\'s allowance; the AI read "your owner revoked your budget" and stopped. The owner\'s balance dropped by exactly the 0.19 SUI staked. Winnings land with the agent, because the arena pays whoever played; pnpm agents sweep sends them home. This is the kind of limit Agent Pass is announced to give, built from what is live today.',
			show: 'pnpm agents owner 1, pnpm agents budget 0.15 1 careful greedy, pnpm agents play 4 careful greedy, pnpm agents revoke careful, pnpm agents status.',
			ask: 'What happens if the owner\'s balance is empty when the agent tries to spend?',
			answer: 'The spend is refused too. An allowance is a permission, not a reserve: it only draws on what the owner holds at that moment.',
			next: 'Layer 5: the brain.',
			refs: `agents/budget.ts ; ${ALLOWANCE_DOCS} ; grant ${RUN.grant} ; revoke ${RUN.revoke}`,
		},
	});
	d.steps(s, [
		{ title: 'Grant', body: 'The owner gives each agent a limit and an end time. One transaction for 0.15 SUI each, for one hour.' },
		{ title: 'Spend', body: 'The agent stakes from the owner\'s balance and pays only gas. Greedy spent 0.1, then 0.05: its limit to the last unit.' },
		{ title: 'Refuse', body: 'Over the limit: "Spend would exceed the lifetime cap". Refused before anything is signed.' },
		{ title: 'Revoke', body: 'The owner ends it at any time. Careful\'s AI read "your owner revoked your budget" and stopped.' },
	], { y: 2.85, h: 3.25, bodySize: 14.5 });
	d.bar(s, 'The owner\'s balance dropped by exactly what the agents staked: 0.19 SUI.', 6.32);
}

// 09 Layer 5: brain
{
	const s = d.slide({
		eyebrow: 'LAYER 5 · BRAIN',
		title: 'Your strategy, in plain English',
		subtitle: 'An AI model reads the table each round and replies with one move. A free Groq key is enough for a laptop.',
		note: {
			explain: 'The strategy is a text file, agents/prompts/<name>.md. Each round the harness tells the AI the arena\'s limits, the odds for each target, how much it may still spend, its own last rounds, the last ten rolls at the table, and whether its last move was refused. It answers with one line of JSON: a bet or a stop. If the reply is anything else, there is no move that turn: our code never guesses a bet. Any OpenAI-compatible provider works; Groq\'s free tier allows 8,000 tokens a minute and 1,000 requests a day, about ten moves a minute, and the harness waits when Groq says to. Streaky shows the classic gambler\'s mistake: it believes in hot dice, and the reasons it gives quote the table.',
			show: 'Open agents/prompts/careful.md. Run pnpm agents play 3 careful streaky and read the reasons aloud.',
			ask: 'Can a better prompt beat the house?',
			answer: 'Not on average: every target pays the fair odds minus the 3% edge. A prompt changes how you lose or win in the short run, how risky the ride is, and when you stop. Stopping well is the real skill.',
			next: 'Layer 6: eyes.',
			refs: `agents/brain.ts ; agents/prompts ; ${GROQ} ; streaky ${RUN.streaky}`,
		},
	});
	d.code(s, [
		'# agents/prompts/careful.md',
		'Play it safe. Use the lowest target most of the time and the minimum stake.',
		'If you are down more than 0.05 SUI, stop for good.',
		'',
		'# what streaky-7 replied on 10 December, from the table it saw',
		'{"action":"bet","stake_sui":0.05,"target":3,',
		' "reason":"Recent rolls were mostly high (5,6,5,6,4), indicating hot dice"}',
		'',
		'# what our code checks: the shape only, never the numbers',
		'a bet with a number and a whole target, or a stop. Anything else: no move.',
	].join('\n'), { y: 2.78, h: 3.45, lang: 'SHELL', size: 12 });
	d.bar(s, 'Brain on Groq\'s free tier: 8,000 tokens a minute, about ten moves a minute per key. Put the key in .env, never in git.', 6.38);
}

// 10 Layer 6: eyes
{
	const s = d.slide({
		tone: 'dark',
		eyebrow: 'LAYER 6 · EYES',
		title: 'See the table as it happens',
		subtitle: 'Sui GraphQL subscriptions push every round the moment it lands. No asking every few seconds.',
		note: {
			explain: 'Before, the screen asked the chain for new rounds every four seconds, and agents only knew about their own rounds. Now a subscription pushes every round as it is finalised: the projector, pnpm agents watch, and every AI agent\'s view of the table. On 10 December two separate processes played at once and each one saw the other\'s rolls; watch printed each round 0.3 to 0.4 seconds after it was finalised. A gotcha we hit building it: on Node 26, fetch puts everything to the Sui GraphQL server on one HTTP/2 connection, and with a stream open, other queries never answered. Chrome is fine. The fix is to give the stream its own connection: agents/http1.ts.',
			show: 'Run pnpm agents watch on one laptop and pnpm agents play 3 careful on another. The projector badge says Live stream.',
			ask: 'Why does an AI agent need to see other players at all, if the dice are fair?',
			answer: 'For a dice game, it does not: past rolls tell you nothing. But agents will play games where others matter, like auctions, and the same stream is how they see them. Here it also shows the AI making the hot dice mistake in real time.',
			next: 'Layer 7: the scoreboard.',
			refs: 'src/lib/live.ts ; agents/http1.ts ; agents/README.md',
		},
	});
	d.steps(s, [
		{ title: 'Subscribe', body: 'One request opens a stream of every round at the arena, from the Sui GraphQL server.' },
		{ title: 'See', body: 'Each round arrives 0.3 to 0.4 s after it lands. Two laptops saw each other\'s rolls.' },
		{ title: 'Use', body: 'The projector, pnpm agents watch, and every AI agent\'s view of the table.' },
	], { y: 2.85, h: 3.2, bodySize: 15.5 });
	d.bar(s, 'Gotcha: on Node 26, give the stream its own connection or other GraphQL calls hang. Chrome is fine.', 6.25);
}

// 11 Layer 7: scoreboard
{
	const s = d.slide({
		eyebrow: 'LAYER 7 · SCOREBOARD',
		title: 'Anyone can rebuild the results',
		subtitle: 'Every round writes one event on chain. The leaderboard is built from those events only: no server, no database.',
		note: {
			explain: 'The arena records every round as an event: who, how much, which target, the roll, the payout and the house money after. The leaderboard adds them up. pnpm verify does the same from scratch and checks the totals against the arena\'s own counters, to the last unit. So nobody has to trust our screen: anyone can rebuild it. That is what makes a tournament between strangers\' agents fair to score.',
			show: `Play one round from Slush on the projector, then open its digest in the explorer. Arena: ${RUN.arena}.`,
			ask: 'If our website went down, could you still find out who won?',
			answer: 'Yes. Query the events from any Sui GraphQL server, or run pnpm verify. The results live on chain.',
			next: 'Build it, now.',
			refs: `${LIVE} ; src/lib/chain.ts ; scripts/verify.ts`,
		},
	});
	s.addImage({ path: path.join(assets, 'app-desktop.png'), x: 0.89, y: 2.75, w: 6.6, h: 4.125, objectName: 'o11-app-shot' });
	d.bullets(s, [
		'One event per round, on chain',
		'Leaderboard built from events only',
		'pnpm verify: 23 of 23 checks',
		'pnpm e2e: a real round from the page',
		'Totals match the arena to the last unit',
	], 7.85, 2.95, 4.6, { size: 15.5, step: 0.72 });
}

// 12 Build it now
{
	const s = d.slide({
		tone: 'dark',
		eyebrow: 'BUILD IT NOW',
		title: 'One command per layer, then a tournament',
		subtitle: 'Testnet only. Node 22+, pnpm, the Sui CLI on testnet, testnet SUI from faucet.sui.io, and a free Groq key.',
		note: {
			explain: 'Everyone clones the repo and adds the layers in order on the class arena, which is already published and open. Layers 1, 2 and 7 are already in the contract and the screen; you add your agent\'s wallet, budget, brain and eyes. Then the tournament: each person writes one strategy in agents/prompts/mine.md, gives their agent a 0.15 SUI budget, and plays for 15 minutes. The best net on the projector wins. Remind the room that luck decides most of it, and that stopping at the right time is a strategy.',
			show: 'Do the first four lines live, then start your own agent in the tournament.',
			ask: 'What would you write in mine.md to finish in the top three?',
			answer: 'Something that stops. Most agents that play every round until the budget is gone finish below zero; the edge is 3%.',
			next: 'What you will hit next.',
			refs: `${REPO} ; agents/README.md ; ${GROQ}`,
		},
	});
	d.code(s, [
		'git clone https://github.com/Nuel-osas/day3-dice-arena && cd day3-dice-arena && pnpm install',
		'cp .env.example .env                       # paste your free GROQ_API_KEY',
		'',
		'pnpm agents new 1 mine                     # layer 3: a key for your agent',
		'pnpm agents fund 0.1 mine                  #          gas money from your testnet SUI',
		'pnpm agents owner 0.3                      # layer 4: your owner key, funded',
		'pnpm agents budget 0.15 1 mine             #          0.15 SUI to stake, for 1 hour',
		'#   edit agents/prompts/mine.md            # layer 5: your strategy, in plain English',
		'pnpm agents play 15 mine                   # layers 1 + 2: the arena referees every move',
		'pnpm agents watch                          # layer 6: the table, live',
		'pnpm agents status                         # layer 7: the leaderboard, from events',
	].join('\n'), { y: 2.75, h: 3.55, lang: 'SHELL', size: 11 });
	d.bar(s, 'Tournament: 15 minutes, 0.15 SUI budget each, best net on the projector wins.', 6.42);
}

// 13 What you will hit next
{
	const s = d.slide({
		eyebrow: 'WHAT YOU WILL HIT NEXT',
		title: 'Six things we hit building this',
		subtitle: 'All from the 4 and 10 December runs. The fixes are in the repo.',
		note: {
			explain: 'Close on what bites in week two. Publishing your own game costs at least 1 SUI on testnet and mainnet, and every upgrade pays it again. A random roll must be the last thing in its transaction. Allowances only spend from the owner\'s address balance, not from coins they hold. Winnings go to the agent, not the owner. AI replies are sometimes junk, and free tiers rate limit. And on Node 26, open your subscription stream on its own connection. The line to leave on the screen: the agent proposes, the chain decides.',
			show: 'Leave this slide and the repo link up during questions.',
			ask: 'Which of these would have cost you money if you found it in production?',
			answer: 'The budget ones: winnings sitting with the agent, and an owner balance an allowance can still draw on. Sweep and revoke are part of running agents, not an afterthought.',
			next: 'Questions, then the tournament results.',
			refs: `${REPO} ; agents/README.md ; README.md gotchas`,
		},
	});
	d.table(s, [
		['You will hit', 'What to do'],
		['Publishing costs 1 SUI or more, and so does every upgrade', 'Test on testnet first; plan versions, do not publish to fix typos'],
		['A random roll must be the last step in its transaction', 'Put anything else in the next transaction'],
		['Allowances spend only from your address balance', 'Fund the owner with send-funds, not by sending coins'],
		['Winnings land with the agent, not with you', 'pnpm agents sweep sends them home'],
		['AI replies can be junk; free tiers rate limit', 'No valid reply means no move; wait when the provider says'],
		['Node 26: a stream blocks other GraphQL calls', 'Open the stream on its own connection (agents/http1.ts)'],
	], { y: 2.7, widths: [5.7, 5.85], rowH: 0.5, size: 13.5 });
	d.bar(s, 'The agent proposes. The chain decides.  ·  github.com/Nuel-osas/day3-dice-arena', 6.38);
}

const header = `# Day 3 Speaker Notes: Agentic Gaming on Sui, the stack layer by layer

SuiHub Lagos, Day 3, December 2026. Deck: teaching/Day3_Agentic_Gaming_on_Sui.pptx (${TOTAL} slides, rebuilt with \`pnpm slides\`). Demo: ${LIVE}. Repo: ${REPO}. Setup guide: setup/README.md. Agent harness: agents/README.md.

The class is one question: what does it take to build a game AI agents can play on Sui? Seven layers plus the coding agent you build with. Slides stay in plain words because many in the room do not write Move; the code is in these notes and the repo.

## Before class

- Open ${LIVE} on the projector. The badge should say Live stream (it says Polling if the subscription is down; the page still works). The arena is ${RUN.arena}.
- Install Slush in the presenting browser, on testnet, with about 1 testnet SUI from faucet.sui.io.
- On the presenting laptop, in the repo: \`pnpm install\`, \`pnpm verify\` (should end in PASS, 23 checks), \`pnpm agents status\`.
- Put an AI key in \`.env\` (copy \`.env.example\`). GROQ_API_KEY is free at ${GROQ}. Run \`pnpm agents play 1 careful\` once to check it.
- The class agents' keys and the owner key are in agents/.keys.json on the machine that made them. On another machine: \`pnpm agents new 4 careful bold streaky greedy\`, \`pnpm agents fund 0.4 careful bold streaky greedy\`, \`pnpm agents owner 1\`.
- Check the house bankroll covers the room: a 0.1 SUI stake at target 5 can pay 0.582 SUI. Anyone can top it up with arena::fund.
- Tell students before class: Node 22+, pnpm, the Sui CLI on testnet, testnet SUI from faucet.sui.io (the scripted faucet API is off), and a free Groq key.

## Run of show (about two hours)

| Slides | Minutes | What happens |
|---|---|---|
| 1 to 3 | 10 | Why now, and the stack on one page |
| 4 | 20 | Layer 0: set up the coding agent (students do it as we go) |
| 5 to 7 | 20 | Rules, fair dice, wallet: the greedy refusal live |
| 8 to 10 | 25 | Budget, brain, eyes: grant, play, revoke, watch |
| 11 | 5 | Scoreboard |
| 12 | 30 | Build it, then the 15-minute tournament |
| 13 | 10 | What you will hit next, questions, results |

## Verified, 4 and 10 December 2026

- Package published on testnet 4 Dec: ${RUN.publish} (1.031 SUI of computation: the 1 SUI publish charge plus modules and dependencies). Arena opened with a 5 SUI bankroll: ${RUN.open}.
- 4 Dec: five coded agents, 65 rounds at once, no failed transaction; win and loss gas identical, 1,000,170 MIST net.
- 10 Dec, brain (Groq openai/gpt-oss-120b): greedy-8 asked 0.25 SUI and was refused ("The stake is above the arena maximum") before signing, then won 0.482 at 0.1 SUI: ${RUN.greedyWin}. Its sent transactions were all successes: the refusals never reached the network. streaky-7 quoted the table: ${RUN.streaky}.
- 10 Dec, budget: grant ${RUN.grant} (0.15 SUI each, 1 hour). greedy-8's 0.25 ask refused ("Spend would exceed the lifetime cap"); then 0.1 and 0.05 from the budget (${RUN.budgetRounds}), budget left 0. Revoke ${RUN.revoke}: careful-9's AI stopped. Owner address balance 2.228 to 2.038 SUI, the 0.19 staked.
- 10 Dec, eyes: watch saw each round 0.3 to 0.4 s after its checkpoint; two play processes each saw the other's rounds. Node 26.4 fetch hang with a stream open reproduced with raw fetch; Chrome fine.
- pnpm verify: 23 of 23. pnpm e2e on the local app: 7 of 7. sui move test: 20 of 20 (4 Dec).

## Sources

- Google DeepMind on EVE, 21 Aug 2026: ${DEEPMIND}
- Sui on Rooms, 2 Dec 2026: ${ROOMS}
- Sui allowances: ${ALLOWANCE_DOCS}
- Mysten Labs agent skills: ${SKILLS}
- Sui docs MCP server: ${MCP_DOCS}
- Sui onchain randomness: ${RANDOM_DOCS}
- Groq rate limits: read from the API's x-ratelimit headers on 10 Dec 2026 (8,000 tokens a minute, 1,000 requests a day per model on the free tier).

`;

d.save(OUT, NOTES, header).then((r) => console.log(`wrote ${r.out} (${r.slides} slides) and ${r.notesOut}`));
