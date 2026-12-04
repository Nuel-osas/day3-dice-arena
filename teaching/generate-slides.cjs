// Day 3 deck: Agentic Gaming on Sui (13 slides) and speaker notes. Run: pnpm slides
// The class rhythm: what agentic coding and agentic gaming are and why now, setting up your agent
// (skills, docs MCP, agent config), what a bad setup writes against a good one, randomness done
// right and the abort attack, game state as objects, agents as players, the Dice Arena demo,
// hands on, take home. Every number is from the testnet run and the checks of 4 December 2026.
const path = require('node:path');
const { createDeck, assets } = require('./deck-kit.cjs');

const LIVE = 'https://day3-dice-arena.vercel.app';
const REPO = 'https://github.com/Nuel-osas/day3-dice-arena';
const SKILLS = 'https://github.com/MystenLabs/skills';
const MCP_DOCS = 'https://docs.sui.io/getting-started/sui-mcp-server';
const RANDOM_DOCS = 'https://docs.sui.io/sui-stack/on-chain-primitives/randomness-onchain';
const OUT = process.env.SLIDES_OUT || path.join(__dirname, 'Day3_Agentic_Gaming_on_Sui.pptx');
const NOTES = path.join(__dirname, 'day3-speaker-notes.md');

const RUN = {
	publish: 'DNHu3wZ9EgzgrvavwMG8LjGjhgoq4zsZphPGpMVddbHZ',
	open: 'Dr55tZ2i4zZ2979kSHygPk7emcVzcu3HxLpzzPa139Ej',
	firstWin: 'HjP3Z6PETnZeRthwDgdKkPGiJHrckJa8AU5nBgo7Jk7r',
	browserRound: 'NxJccHq6TcvFs7ANhEt284ixcyHahTuoFRk2cTMo4ig',
	arena: '0x9be0053efdffef4550b9a36e46d6cfb20139651b9bb06ebbef2edbe03e514a85',
};

const d = createDeck({
	title: 'Agentic Gaming on Sui: Set Up Your AI Agent and Build a Game Agents Can Play',
	subject: 'SuiHub Lagos, Day 3, December 2026',
	footerLeft: 'SUIHUB LAGOS · DECEMBER 2026',
	footerRight: 'DAY 3 · AGENTIC GAMING',
	total: 13,
	glow: path.join(assets, 'cover-glow.png'),
});

// 01 Cover
d.cover({
	glyph: '6',
	name: 'dice arena',
	subtitle: 'Agentic gaming on Sui',
	blurb: 'Set up your AI coding agent to write current Sui, build a fully onchain game with fair randomness, and let agents with their own keys play it while the chain keeps score.',
	link: LIVE,
	label: '[ SUIHUB LAGOS · DAY 3 · DECEMBER 2026 ]',
	note: {
		explain: 'Two halves today. First we set up the AI agent most of you already code with, so it writes current Sui instead of code from old tutorials. Then we use it on a game, because a game is where a careless line costs money: randomness, many small transactions, and players that never sleep.',
		show: `Open ${LIVE} on the projector. The leaderboard and the round feed are live from testnet; five agents played 65 rounds on it before class.`,
		ask: 'Who here writes code with Claude Code, Cursor, Codex or Copilot? Who has seen it write Sui code that no longer works?',
		answer: 'Most hands go up for both. The agent is not wrong about Move in general; it is out of date about Sui in particular, and nobody told it the rules of your project.',
		next: 'What agentic coding and agentic gaming mean.',
		refs: `${LIVE} ; ${REPO}`,
	},
});

// 02 What and why now
d.statement({
	eyebrow: 'WHAT AND WHY NOW',
	line1: 'Agents write your code. Agents play your game.',
	line2: 'Set yours up right.\nThen build for both.',
	body: 'Agentic coding: an AI agent beside you reads your project and writes the code. Agentic gaming: agents are the players, with their own keys, their own budget and a strategy. Mysten now ships official agent skills and a live docs server, and a fully onchain game shows fast whether your agent writes safe, current Sui.',
	note: {
		explain: 'Agentic coding is the agent writing code with you. Agentic gaming is the agent as a player: a keypair, a balance, a strategy, a loop that sends transactions. Why now: on 4 December Mysten updated its 31 official skills with evals checked against the source, the Sui docs MCP server serves docs that are hours old, not months, and @mysten/sui is on 3.x with gRPC as the default client.',
		show: `Show ${SKILLS} and its commit list: updated today.`,
		ask: 'What does an agent need to play a game on chain?',
		answer: 'A key to sign with, SUI for stakes and gas, a way to read the game, and rules for when to stop. No wallet app and no browser.',
		next: 'Setting up your coding agent.',
		refs: `${SKILLS} ; ${MCP_DOCS}`,
	},
});

// 03 Three layers
{
	const s = d.slide({
		eyebrow: 'SET UP YOUR AGENT',
		title: 'Three layers, about 20 minutes',
		subtitle: 'Run on 4 December with skills CLI 1.10.1, Claude Code and Codex CLI 0.164.0. Each installs into the project you run it in.',
		note: {
			explain: 'Skills are what the agent knows: folders with a SKILL.md that the agent loads only when your request matches its description. The docs MCP server is what it can look up while it works. The agent config is what it must do in this project, read at the start of every session. Each layer fixes a different failure: not knowing, being out of date, and ignoring your rules.',
			show: 'Open setup/README.md in the repo; it is the step by step for this half.',
			ask: 'If the skills already explain Sui, why also connect the docs server?',
			answer: 'Skills are a snapshot of when you installed them. The server searches the current docs, blogs and source, so it knows what shipped this week.',
			next: 'Which skills to install.',
			refs: `setup/README.md ; ${SKILLS} ; ${MCP_DOCS}`,
		},
	});
	d.steps(s, [
		{ title: 'Skills', body: 'What it knows. 31 official Sui skills from Mysten Labs: Move, PTBs, randomness, publishing, SDKs. Loaded only when a request matches.' },
		{ title: 'Docs MCP', body: 'What it can look up. sui.mcp.kapa.ai searches the current Sui docs, blogs and source. Sign in with Google or GitHub.' },
		{ title: 'Agent config', body: 'What it must do here. CLAUDE.md for Claude Code, AGENTS.md for Codex and Cursor: current APIs and your project\'s rules.' },
	], { y: 2.85, h: 3.25, bodySize: 15.5 });
	d.bar(s, 'This repo ships all three: skills-lock.json, .mcp.json and .cursor/mcp.json, CLAUDE.md and AGENTS.md.');
}

// 04 Which skills
{
	const s = d.slide({
		eyebrow: 'SKILLS',
		title: 'Which skills, and why not all 31',
		subtitle: 'Mysten\'s starter set, plus what a game with agents needs. Pinned in skills-lock.json; npx skills install restores all 8.',
		note: {
			explain: 'Every installed skill keeps its description in the agent\'s context, so 31 skills cost context on every request, and two skills that both claim publishing or PTBs make the agent pick the wrong one. Mysten says it in its own README. Start with the starter set and add a skill when you start the work it covers. The CLI ends every install with a warning worth reading aloud: review skills before use, they run with full agent permissions.',
			show: 'npx skills add mystenlabs/skills --list, then npx skills install in the repo. Show .claude/skills and .agents/skills appear.',
			ask: 'Which skill would have stopped a public function taking Random?',
			answer: 'onchain-randomness. It names the public_random lint, the abort attack and the gas rule.',
			next: 'The docs server and the agent config.',
			refs: `${SKILLS}#install ; skills-lock.json`,
		},
	});
	d.table(s, [
		['Skill', 'What it gives your agent today'],
		['sui-overview, sui-move, sui-move-project', 'Mysten\'s starter set: Sui, Move on Sui, Move.toml and Published.toml'],
		['onchain-randomness', 'The Random object, private entry, the four attacks, gas balance'],
		['ptbs', 'Programmable transactions and what may follow a Random call'],
		['sui-ts-sdk-backend', 'Agents without the CLI: keys, gRPC client, signing, executors'],
		['move-unit-testing, frontend-apps', 'Tests for every abort, and current dApp Kit for the screen'],
	], { y: 2.78, widths: [4.6, 6.95], rowH: 0.5, size: 14, monoCols: [0] });
	d.bar(s, '"Installing all 31 skills adds real context overhead and can cause trigger collisions." MystenLabs/skills README', 6.0);
}

// 05 Docs MCP and the config
{
	const s = d.slide({
		tone: 'dark',
		eyebrow: 'DOCS MCP AND AGENT CONFIG',
		title: 'Connect the docs, then write the rules down',
		subtitle: 'From docs.sui.io and the Codex CLI\'s own help. Signing in is OAuth; each person gets 300 searches and 300 fetches a day.',
		note: {
			explain: 'The MCP server exposes two tools: search_sui_knowledge_sources and get_sui_knowledge_documents. Claude Code saves it for you with the default command; --scope project writes .mcp.json so everyone who clones the repo gets it. Codex is not in the Sui docs: the commands come from codex mcp --help. For the config, install generate-sui-agent-config and ask the agent for a CLAUDE.md. It writes skills to install, where the SDK\'s own LLM docs are (node_modules/@mysten/*/docs/llms-index.md), the official sources, and a legacy to current API table.',
			show: 'Run /mcp in Claude Code and sign in. Then ask: how do programmable transaction blocks work on Sui? Check it cites docs.sui.io.',
			ask: 'Why commit CLAUDE.md to the repo instead of keeping it on your machine?',
			answer: 'Every agent that works on the repo, yours or a teammate\'s, then follows the same rules: the same APIs, the same randomness rules, the same commands.',
			next: 'What the difference looks like in code.',
			refs: `${MCP_DOCS} ; generate-sui-agent-config in ${SKILLS}`,
		},
	});
	d.code(s, [
		'# Skills, pinned for this repo',
		'npx skills install',
		'',
		'# Sui docs MCP server',
		'claude mcp add --transport http sui-docs https://sui.mcp.kapa.ai      # then /mcp',
		'codex mcp add sui-docs --url https://sui.mcp.kapa.ai',
		'codex mcp login sui-docs',
		'# Cursor: .cursor/mcp.json  {"mcpServers":{"sui-docs":{"type":"http","url":"https://sui.mcp.kapa.ai"}}}',
		'',
		'# Agent config, with generate-sui-agent-config installed, ask your agent:',
		'#   "Generate a CLAUDE.md for this Sui project"    (AGENTS.md for Codex and Cursor)',
	].join('\n'), { y: 2.75, h: 3.45, lang: 'SHELL', size: 11.5 });
	d.bar(s, 'Read what it writes: the skill\'s install line, npx skills <url>, fails with skills CLI 1.10.1. Use npx skills add.', 6.35);
}

// 06 Bad setup, good setup
{
	const s = d.slide({
		eyebrow: 'BAD SETUP, GOOD SETUP',
		title: 'What the agent writes',
		subtitle: 'The left column is what Mysten\'s skills tell agents to stop writing. The right column is this repo.',
		note: {
			explain: 'An agent without setup is not stupid, it is trained on years of Sui code, most of it from before gRPC, before Transaction replaced TransactionBlock, before the public_random lint. It also does not know your project: that the arena id lives in config.ts, that play must be the last call. Each line on the left still shows up in tutorials, and each one on the right is in this repo.',
			show: 'Open CLAUDE.md, the Current APIs table. Then move/dice_arena/Move.toml, the [lints] section.',
			ask: 'Which line on the left costs money if it ships?',
			answer: 'The public function taking Random. The others break the build or the app; that one builds, deploys, and lets anyone win every round.',
			next: 'Why that one is so dangerous.',
			refs: 'CLAUDE.md ; generate-sui-agent-config and onchain-randomness skills',
		},
	});
	d.compare(s,
		{ title: 'Without setup', step: 0.7, bullets: ['SuiClient over JSON-RPC, TransactionBlock, tx.pure(6)', 'effects.status.status, from an old tutorial', 'public fun roll(r: &Random), which builds with a warning', 'Guesses an API, or borrows one from another chain'] },
		{ title: 'With setup', step: 0.7, bullets: ['SuiGrpcClient, Transaction, tx.pure.u8(6)', 'Transaction ?? FailedTransaction, then effects.status.success', 'entry fun play; public_random = "deny" stops a public one', 'Asks the docs server and cites docs.sui.io'] },
		{ y: 2.6, h: 4.15 });
}

// 07 The abort attack
d.statement({
	eyebrow: 'RANDOMNESS',
	line1: 'One public function and the house loses every round.',
	line2: 'A contract that can see the roll\ncan refuse to lose.',
	body: 'If play were public, an attacker\'s module could call it, check the result and abort on a loss. The whole transaction rolls back, the stake comes home, and only wins land. Sui gives four rules against this, and Dice Arena follows all of them.',
	note: {
		explain: 'Walk through the attack slowly. The attacker writes a module with one function: call victim::play, read whether it won, assert!(won). On a loss the assert aborts, every effect is undone including the stake leaving the wallet, and the attacker tries again. They only pay gas for the losses. Over a hundred tries they win every round they keep.',
		show: 'Write the five line attacker module on the board, from the onchain-randomness skill.',
		ask: 'The attacker pays gas on every aborted try. Why is it still worth it?',
		answer: 'A failed round costs about 0.001 SUI of gas; a kept win at target 5 pays almost 6x the stake. The attacker only needs the wins to outweigh the gas.',
		next: 'The four rules.',
		refs: `${RANDOM_DOCS} ; onchain-randomness/security.md`,
	},
});

// 08 Four attacks
{
	const s = d.slide({
		eyebrow: 'RANDOMNESS DONE RIGHT',
		title: 'Four attacks, and what stops each',
		subtitle: 'From Sui\'s randomness docs and the onchain-randomness skill. The right column was checked on testnet on 4 December.',
		note: {
			explain: 'Composition: private entry means no module can call play at all, and the lint set to deny means nobody can add a public version by accident. PTB chaining: the protocol itself rejects a transaction with a Move call after a Random call; pnpm verify sends one to simulation and gets "Commands following a command with Random can only be TransferObjects or MergeCoins". Generator leak: the generator is made inside play. Gas: if losing cost more gas than winning, an attacker could set a budget only wins fit; we measured both at the same cost.',
			show: 'Run pnpm verify. Point at the PTB line and the lint line in the output.',
			ask: 'Why does the bankroll check have to come before the roll?',
			answer: 'If a win could abort because the bankroll is short, a player would see wins fail and losses succeed. Every check runs first, so the roll is the last thing that can decide anything.',
			next: 'The contract itself.',
			refs: `scripts/verify.ts ; move/dice_arena/README.md ; ${RANDOM_DOCS}`,
		},
	});
	d.table(s, [
		['Attack', 'How it works', 'What stops it in Dice Arena'],
		['Composition', 'Another module wraps the roll and aborts on a loss', 'play is a private entry; public_random = "deny" in Move.toml'],
		['PTB chaining', 'A later command reads the result and aborts', 'Sui rejects any command but TransferObjects or MergeCoins after it'],
		['Generator leak', 'Serialize the generator and predict the roll', 'Made inside play, passed only to a public(package) helper'],
		['Gas budget', 'A budget that only the winning path fits', 'Measured equal: 0.001 SUI computation, 0.0017 SUI storage'],
	], { y: 2.78, widths: [2.15, 4.3, 5.1], rowH: 0.62, size: 14 });
	d.bar(s, 'Every check (open, target 1 to 5, stake limits, bankroll covers a win) runs before the roll.', 6.15);
}

// 09 Game state as objects
{
	const s = d.slide({
		tone: 'dark',
		eyebrow: 'GAME STATE AS OBJECTS',
		title: 'A shared arena, one private entry',
		subtitle: 'move/dice_arena/sources/arena.move. 20 unit tests cover every abort. Published on testnet for 1.031 SUI of computation.',
		note: {
			explain: 'The arena is one shared object holding the bankroll as a Balance<SUI>. play is the only way to roll. settle does the work: every check, then the roll, then the payout with balance::send_funds, so the winner is paid into their address balance in the same transaction, then one flat event. The admin cap is derived from the arena id with derived_object::claim, so there is exactly one and it can be found from the arena. Publishing cost 1.031 SUI: the new 1 SUI publish charge, 0.01 per module and per dependency, from Day 2. An upgrade pays the charge again, so plan versions.',
			show: 'Open arena.move next to this slide. Then sui move test: 20 passed.',
			ask: 'Why emit the roll in an event when anyone can see it?',
			answer: 'The event is only visible after the transaction has run and nothing can follow play in it. The leaderboard is rebuilt from those events, so nobody has to trust our screen.',
			next: 'The players.',
			refs: `move/dice_arena ; publish ${RUN.publish}`,
		},
	});
	d.code(s, [
		'public struct Arena has key { id: UID, state: ArenaState, bankroll: Balance<SUI>, min_stake: u64, ... }',
		'',
		'entry fun play(arena: &mut Arena, stake: Coin<SUI>, target: u8, r: &Random, ctx: &mut TxContext) {',
		'    let mut generator = r.new_generator(ctx);        // made here, never passed in',
		'    arena.settle(stake.into_balance(), target, &mut generator, ctx);',
		'}',
		'',
		'// settle, shortened: every check first, then the roll',
		'let roll = generator.generate_u8_in_range(1, 6);',
		'let won = roll > target;',
		'if (won) balance::send_funds(arena.bankroll.split(payout), ctx.sender());   // paid in the same tx',
		'emit(RoundPlayedEvent { arena_id, round, player, stake, target, roll, won, payout, bankroll });',
	].join('\n'), { y: 2.78, h: 4.05, lang: 'MOVE', size: 11 });
}

// 10 Agents as players
{
	const s = d.slide({
		eyebrow: 'AGENTS AS PLAYERS',
		title: 'A key, a budget, a strategy, a loop',
		subtitle: 'agents/: @mysten/sui 3.1 with SuiGrpcClient, no wallet and no CLI inside the agent.',
		note: {
			explain: 'An agent reads the arena and its own balance, asks its strategy for a stake and a target, sends one transaction from its own key, and reads the roll from the event. Each agent pays gas from its own address balance, so five agents never fight over gas coins; the shared arena is ordered by consensus. On 4 December five agents played 65 rounds at the same time with no failed transaction. With a 3% edge every strategy loses 3% of what it stakes on average: the leaderboard after 13 rounds is mostly luck, which is worth saying out loud.',
			show: 'pnpm agents status, then pnpm agents play 5 and watch the projector.',
			ask: 'Could an agent simulate a round first and only send it if the simulation wins?',
			answer: 'No. The roll in a simulation is not the roll validators draw when the transaction runs, and nothing can follow play to undo a loss.',
			next: 'The demo.',
			refs: 'agents/strategies.ts ; agents/cli.ts ; agents/README.md',
		},
	});
	d.code(s, [
		'export const martingale: Strategy = {',
		'  name: \'martingale\',',
		'  decide: (v) => {',
		'    let streak = 0;                    // losses in a row',
		'    for (let i = v.history.length - 1;',
		'         i >= 0 && !v.history[i].won; i--) streak++;',
		'    return fit(v, v.arena.minStake * 2n ** BigInt(streak), 3);',
		'  },',
		'};',
		'',
		'// each agent, each round, all five at once',
		'const bet = strategy.decide({ arena, balance, history });',
		'const tx = playTransaction(bet.stake, bet.target);',
		'await client.signAndExecuteTransaction({ transaction: tx, signer });',
	].join('\n'), { x: 0.89, y: 2.78, w: 6.9, h: 4.05, size: 10.5 });
	d.bullets(s, [
		'One Ed25519 key per agent, in a gitignored file',
		'Funded from your wallet with sui client send-funds',
		'Gas from its own address balance: no coins to fight over',
		'One shared arena; consensus orders the rounds',
		'5 agents, 65 rounds at once, 0 failed',
	], 8.05, 2.95, 4.4, { size: 15, step: 0.78 });
}

// 11 The demo
{
	const s = d.slide({
		tone: 'dark',
		eyebrow: 'THE DEMO',
		title: 'Dice Arena, live on testnet',
		subtitle: 'day3-dice-arena.vercel.app. No server, no database: the arena over gRPC, every round over GraphQL.',
		note: {
			explain: 'The screen is built from chain alone: the arena object for the stats, RoundPlayedEvent for the feed and the leaderboard. pnpm verify rebuilds the same numbers and checks them against the arena\'s own counters and bankroll, to the MIST. pnpm e2e opens the live site in headless Chrome, connects a test wallet that signs in Node, plays a real round and checks the page against the event. Running it for real: the house can pause, resume, change limits and withdraw; an upgrade pays the publish charge again; measure gas on each network before you trust the balance.',
			show: `Play one round from Slush on the projector. Then open the digest in the explorer. Arena: ${RUN.arena}.`,
			ask: 'What would you need to run this on mainnet?',
			answer: 'A bankroll you can lose, limits that match it, an audit of the Move, the same gas measurement on mainnet, and a plan for the admin cap. The code itself does not change.',
			next: 'Your turn.',
			refs: `${LIVE} ; scripts/verify.ts ; scripts/e2e.ts`,
		},
	});
	s.addImage({ path: path.join(assets, 'app-desktop.png'), x: 0.89, y: 2.75, w: 6.6, h: 4.125, objectName: 'o11-app-shot' });
	d.bullets(s, [
		'pnpm verify: 14 of 14 checks against chain',
		'pnpm e2e: a real round from the live page',
		'Leaderboard rebuilt from events only',
		'House: pause, resume, limits, withdraw',
		'Upgrades pay the 1 SUI charge again',
	], 7.85, 2.95, 4.6, { size: 15, step: 0.78, dot: 'A3B2FF', color: 'DFE4FF' });
}

// 12 Hands on
{
	const s = d.slide({
		eyebrow: 'HANDS ON',
		title: 'Try it now',
		subtitle: 'Testnet only. Get testnet SUI at faucet.sui.io. Everything plays on the class arena already in src/lib/config.ts.',
		note: {
			explain: 'Steps 1 and 2 work for everyone with a laptop or a phone. Steps 3 to 5 need the repo, Node 22 and the Sui CLI on testnet. Faucet: the old scripted faucet API on testnet now answers "CI compatibility is disabled"; the newer one works from code but makes you solve a proof of work, 57 seconds for 1 SUI on a laptop. So take SUI from faucet.sui.io once, and fund your agents from your own wallet with pnpm agents fund.',
			show: 'Do step 3 live: pnpm agents new 3, pnpm agents fund 0.3, pnpm agents play 10. The three new players appear on the projector.',
			ask: 'Whose strategy is on top after ten rounds, and is it the best strategy?',
			answer: 'Someone is on top; it is almost never because the strategy is better. The edge is the same 3% for everyone. Run it longer and watch the leader change.',
			next: 'Take home.',
			refs: `${LIVE} ; ${REPO} ; setup/README.md`,
		},
	});
	d.steps(s, [
		{ title: 'Set up', body: 'In the repo: npx skills install, then connect the Sui docs MCP server.' },
		{ title: 'Play', body: 'Open day3-dice-arena.vercel.app, connect Slush on testnet, roll once.' },
		{ title: 'Agents', body: 'pnpm agents new 3, fund 0.3, play 10. Watch them on the projector.' },
		{ title: 'Strategy', body: 'Write mine in agents/strategies.ts and climb the leaderboard.' },
		{ title: 'Extend it', body: 'Ask your agent for play_double, two dice. Check it against the four rules.' },
	], { y: 3.0, h: 3.3, bodySize: 14.5 });
}

// 13 Take home
d.statement({
	eyebrow: 'TAKE HOME',
	line1: 'Set the agent up once. Check what it writes.',
	line2: 'Games are where careless\nrandomness costs money.',
	body: `Skills for what your agent knows, the docs server for what changed this week, a config for your project's rules. Then a private entry for every roll, every check before it, and a leaderboard anyone can rebuild from events. Code: ${REPO.replace('https://', '')}.`,
	note: {
		explain: 'Close on the two habits. The agent setup is a one-time cost per project and it pays off on every prompt. The randomness rules are short enough to remember: private entry, generator inside, checks first, nothing after, gas balanced.',
		show: 'Leave the repo link and the live arena on screen while people ask questions.',
		ask: 'What game, or what agent, will you build first?',
		answer: 'Collect three ideas and say which rule from today each one needs most.',
		next: 'Questions.',
		refs: `${REPO} ; ${LIVE}`,
	},
});

const header = `# Day 3 Speaker Notes: Agentic Gaming on Sui

SuiHub Lagos, Day 3, December 2026. Deck: teaching/Day3_Agentic_Gaming_on_Sui.pptx (13 slides, rebuilt with \`pnpm slides\`). Demo: ${LIVE}. Repo: ${REPO}. Setup guide: setup/README.md.

## Before class

- Open ${LIVE} on the projector. The stats should load and the status should say Open. The arena is ${RUN.arena}.
- Install Slush in the presenting browser, on testnet, with about 1 testnet SUI from faucet.sui.io.
- On the presenting laptop, in the repo: \`pnpm install\`, \`pnpm verify\` (should end in PASS), and \`pnpm agents status\`. The agent keys from the class run are in agents/.keys.json on the machine that made them; on another machine run \`pnpm agents new 5\` and fund them.
- Check the house bankroll covers the room: a 0.1 SUI stake at target 5 can pay 0.582 SUI. Anyone can top it up by calling arena::fund with a coin, if many people will play at the maximum.
- Students: a laptop with Node 22+, pnpm and the Sui CLI on testnet, their AI coding agent signed in, and testnet SUI from faucet.sui.io (the scripted testnet faucet API is off).

## Run of show (about two hours)

| Slides | Minutes | What happens |
|---|---|---|
| 1 to 2 | 10 | What agentic coding and agentic gaming are, why now |
| 3 to 6 | 30 | Set up the agent: skills, docs MCP, agent config, bad against good (students do it as we go) |
| 7 to 9 | 25 | The abort attack, the four rules, the contract |
| 10 to 11 | 20 | Agents as players, the live demo |
| 12 to 13 | 35 | Hands on, take home, questions |

## Verified, 4 December 2026

- Package published on testnet: ${RUN.publish} (computation 1.031 SUI: the 1 SUI publish charge, 0.01 for the module, 0.02 for two dependencies, 0.001 computation).
- Arena opened with a 5 SUI bankroll: ${RUN.open}.
- Five agents, 65 rounds at once, no failed transaction; first win ${RUN.firstWin}.
- A round played from the live site by the e2e test wallet: ${RUN.browserRound}.
- pnpm verify: 14 of 14. pnpm e2e on the live site: 7 of 7.

## Sources

- Mysten Labs agent skills: ${SKILLS}
- Sui docs MCP server: ${MCP_DOCS}
- Sui onchain randomness: ${RANDOM_DOCS}
- skills CLI 1.10.1 and Codex CLI 0.164.0 help output, run 4 December 2026.

`;

d.save(OUT, NOTES, header).then((r) => console.log(`wrote ${r.out} (${r.slides} slides) and ${r.notesOut}`));
