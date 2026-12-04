# Day 3 Speaker Notes: Agentic Gaming on Sui

SuiHub Lagos, Day 3, December 2026. Deck: teaching/Day3_Agentic_Gaming_on_Sui.pptx (13 slides, rebuilt with `pnpm slides`). Demo: https://day3-dice-arena.vercel.app. Repo: https://github.com/Nuel-osas/day3-dice-arena. Setup guide: setup/README.md.

## Before class

- Open https://day3-dice-arena.vercel.app on the projector. The stats should load and the status should say Open. The arena is 0x9be0053efdffef4550b9a36e46d6cfb20139651b9bb06ebbef2edbe03e514a85.
- Install Slush in the presenting browser, on testnet, with about 1 testnet SUI from faucet.sui.io.
- On the presenting laptop, in the repo: `pnpm install`, `pnpm verify` (should end in PASS), and `pnpm agents status`. The agent keys from the class run are in agents/.keys.json on the machine that made them; on another machine run `pnpm agents new 5` and fund them.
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

- Package published on testnet: DNHu3wZ9EgzgrvavwMG8LjGjhgoq4zsZphPGpMVddbHZ (computation 1.031 SUI: the 1 SUI publish charge, 0.01 for the module, 0.02 for two dependencies, 0.001 computation).
- Arena opened with a 5 SUI bankroll: Dr55tZ2i4zZ2979kSHygPk7emcVzcu3HxLpzzPa139Ej.
- Five agents, 65 rounds at once, no failed transaction; first win HjP3Z6PETnZeRthwDgdKkPGiJHrckJa8AU5nBgo7Jk7r.
- A round played from the live site by the e2e test wallet: NxJccHq6TcvFs7ANhEt284ixcyHahTuoFRk2cTMo4ig.
- pnpm verify: 14 of 14. pnpm e2e on the live site: 7 of 7.

## Sources

- Mysten Labs agent skills: https://github.com/MystenLabs/skills
- Sui docs MCP server: https://docs.sui.io/getting-started/sui-mcp-server
- Sui onchain randomness: https://docs.sui.io/sui-stack/on-chain-primitives/randomness-onchain
- skills CLI 1.10.1 and Codex CLI 0.164.0 help output, run 4 December 2026.


## 01. dice arena: Agentic gaming on Sui

EXPLAIN
Two halves today. First we set up the AI agent most of you already code with, so it writes current Sui instead of code from old tutorials. Then we use it on a game, because a game is where a careless line costs money: randomness, many small transactions, and players that never sleep.

SHOW / DO
Open https://day3-dice-arena.vercel.app on the projector. The leaderboard and the round feed are live from testnet; five agents played 65 rounds on it before class.

ASK THE ROOM
Who here writes code with Claude Code, Cursor, Codex or Copilot? Who has seen it write Sui code that no longer works?

EXPECTED ANSWER
Most hands go up for both. The agent is not wrong about Move in general; it is out of date about Sui in particular, and nobody told it the rules of your project.

TRANSITION
What agentic coding and agentic gaming mean.

REFERENCES
https://day3-dice-arena.vercel.app ; https://github.com/Nuel-osas/day3-dice-arena

## 02. Agents write your code. Agents play your game.

EXPLAIN
Agentic coding is the agent writing code with you. Agentic gaming is the agent as a player: a keypair, a balance, a strategy, a loop that sends transactions. Why now: on 4 December Mysten updated its 31 official skills with evals checked against the source, the Sui docs MCP server serves docs that are hours old, not months, and @mysten/sui is on 3.x with gRPC as the default client.

SHOW / DO
Show https://github.com/MystenLabs/skills and its commit list: updated today.

ASK THE ROOM
What does an agent need to play a game on chain?

EXPECTED ANSWER
A key to sign with, SUI for stakes and gas, a way to read the game, and rules for when to stop. No wallet app and no browser.

TRANSITION
Setting up your coding agent.

REFERENCES
https://github.com/MystenLabs/skills ; https://docs.sui.io/getting-started/sui-mcp-server

## 03. Three layers, about 20 minutes

EXPLAIN
Skills are what the agent knows: folders with a SKILL.md that the agent loads only when your request matches its description. The docs MCP server is what it can look up while it works. The agent config is what it must do in this project, read at the start of every session. Each layer fixes a different failure: not knowing, being out of date, and ignoring your rules.

SHOW / DO
Open setup/README.md in the repo; it is the step by step for this half.

ASK THE ROOM
If the skills already explain Sui, why also connect the docs server?

EXPECTED ANSWER
Skills are a snapshot of when you installed them. The server searches the current docs, blogs and source, so it knows what shipped this week.

TRANSITION
Which skills to install.

REFERENCES
setup/README.md ; https://github.com/MystenLabs/skills ; https://docs.sui.io/getting-started/sui-mcp-server

## 04. Which skills, and why not all 31

EXPLAIN
Every installed skill keeps its description in the agent's context, so 31 skills cost context on every request, and two skills that both claim publishing or PTBs make the agent pick the wrong one. Mysten says it in its own README. Start with the starter set and add a skill when you start the work it covers. The CLI ends every install with a warning worth reading aloud: review skills before use, they run with full agent permissions.

SHOW / DO
npx skills add mystenlabs/skills --list, then npx skills install in the repo. Show .claude/skills and .agents/skills appear.

ASK THE ROOM
Which skill would have stopped a public function taking Random?

EXPECTED ANSWER
onchain-randomness. It names the public_random lint, the abort attack and the gas rule.

TRANSITION
The docs server and the agent config.

REFERENCES
https://github.com/MystenLabs/skills#install ; skills-lock.json

## 05. Connect the docs, then write the rules down

EXPLAIN
The MCP server exposes two tools: search_sui_knowledge_sources and get_sui_knowledge_documents. Claude Code saves it for you with the default command; --scope project writes .mcp.json so everyone who clones the repo gets it. Codex is not in the Sui docs: the commands come from codex mcp --help. For the config, install generate-sui-agent-config and ask the agent for a CLAUDE.md. It writes skills to install, where the SDK's own LLM docs are (node_modules/@mysten/*/docs/llms-index.md), the official sources, and a legacy to current API table.

SHOW / DO
Run /mcp in Claude Code and sign in. Then ask: how do programmable transaction blocks work on Sui? Check it cites docs.sui.io.

ASK THE ROOM
Why commit CLAUDE.md to the repo instead of keeping it on your machine?

EXPECTED ANSWER
Every agent that works on the repo, yours or a teammate's, then follows the same rules: the same APIs, the same randomness rules, the same commands.

TRANSITION
What the difference looks like in code.

REFERENCES
https://docs.sui.io/getting-started/sui-mcp-server ; generate-sui-agent-config in https://github.com/MystenLabs/skills

## 06. What the agent writes

EXPLAIN
An agent without setup is not stupid, it is trained on years of Sui code, most of it from before gRPC, before Transaction replaced TransactionBlock, before the public_random lint. It also does not know your project: that the arena id lives in config.ts, that play must be the last call. Each line on the left still shows up in tutorials, and each one on the right is in this repo.

SHOW / DO
Open CLAUDE.md, the Current APIs table. Then move/dice_arena/Move.toml, the [lints] section.

ASK THE ROOM
Which line on the left costs money if it ships?

EXPECTED ANSWER
The public function taking Random. The others break the build or the app; that one builds, deploys, and lets anyone win every round.

TRANSITION
Why that one is so dangerous.

REFERENCES
CLAUDE.md ; generate-sui-agent-config and onchain-randomness skills

## 07. One public function and the house loses every round.

EXPLAIN
Walk through the attack slowly. The attacker writes a module with one function: call victim::play, read whether it won, assert!(won). On a loss the assert aborts, every effect is undone including the stake leaving the wallet, and the attacker tries again. They only pay gas for the losses. Over a hundred tries they win every round they keep.

SHOW / DO
Write the five line attacker module on the board, from the onchain-randomness skill.

ASK THE ROOM
The attacker pays gas on every aborted try. Why is it still worth it?

EXPECTED ANSWER
A failed round costs about 0.001 SUI of gas; a kept win at target 5 pays almost 6x the stake. The attacker only needs the wins to outweigh the gas.

TRANSITION
The four rules.

REFERENCES
https://docs.sui.io/sui-stack/on-chain-primitives/randomness-onchain ; onchain-randomness/security.md

## 08. Four attacks, and what stops each

EXPLAIN
Composition: private entry means no module can call play at all, and the lint set to deny means nobody can add a public version by accident. PTB chaining: the protocol itself rejects a transaction with a Move call after a Random call; pnpm verify sends one to simulation and gets "Commands following a command with Random can only be TransferObjects or MergeCoins". Generator leak: the generator is made inside play. Gas: if losing cost more gas than winning, an attacker could set a budget only wins fit; we measured both at the same cost.

SHOW / DO
Run pnpm verify. Point at the PTB line and the lint line in the output.

ASK THE ROOM
Why does the bankroll check have to come before the roll?

EXPECTED ANSWER
If a win could abort because the bankroll is short, a player would see wins fail and losses succeed. Every check runs first, so the roll is the last thing that can decide anything.

TRANSITION
The contract itself.

REFERENCES
scripts/verify.ts ; move/dice_arena/README.md ; https://docs.sui.io/sui-stack/on-chain-primitives/randomness-onchain

## 09. A shared arena, one private entry

EXPLAIN
The arena is one shared object holding the bankroll as a Balance<SUI>. play is the only way to roll. settle does the work: every check, then the roll, then the payout with balance::send_funds, so the winner is paid into their address balance in the same transaction, then one flat event. The admin cap is derived from the arena id with derived_object::claim, so there is exactly one and it can be found from the arena. Publishing cost 1.031 SUI: the new 1 SUI publish charge, 0.01 per module and per dependency, from Day 2. An upgrade pays the charge again, so plan versions.

SHOW / DO
Open arena.move next to this slide. Then sui move test: 20 passed.

ASK THE ROOM
Why emit the roll in an event when anyone can see it?

EXPECTED ANSWER
The event is only visible after the transaction has run and nothing can follow play in it. The leaderboard is rebuilt from those events, so nobody has to trust our screen.

TRANSITION
The players.

REFERENCES
move/dice_arena ; publish DNHu3wZ9EgzgrvavwMG8LjGjhgoq4zsZphPGpMVddbHZ

## 10. A key, a budget, a strategy, a loop

EXPLAIN
An agent reads the arena and its own balance, asks its strategy for a stake and a target, sends one transaction from its own key, and reads the roll from the event. Each agent pays gas from its own address balance, so five agents never fight over gas coins; the shared arena is ordered by consensus. On 4 December five agents played 65 rounds at the same time with no failed transaction. With a 3% edge every strategy loses 3% of what it stakes on average: the leaderboard after 13 rounds is mostly luck, which is worth saying out loud.

SHOW / DO
pnpm agents status, then pnpm agents play 5 and watch the projector.

ASK THE ROOM
Could an agent simulate a round first and only send it if the simulation wins?

EXPECTED ANSWER
No. The roll in a simulation is not the roll validators draw when the transaction runs, and nothing can follow play to undo a loss.

TRANSITION
The demo.

REFERENCES
agents/strategies.ts ; agents/cli.ts ; agents/README.md

## 11. Dice Arena, live on testnet

EXPLAIN
The screen is built from chain alone: the arena object for the stats, RoundPlayedEvent for the feed and the leaderboard. pnpm verify rebuilds the same numbers and checks them against the arena's own counters and bankroll, to the MIST. pnpm e2e opens the live site in headless Chrome, connects a test wallet that signs in Node, plays a real round and checks the page against the event. Running it for real: the house can pause, resume, change limits and withdraw; an upgrade pays the publish charge again; measure gas on each network before you trust the balance.

SHOW / DO
Play one round from Slush on the projector. Then open the digest in the explorer. Arena: 0x9be0053efdffef4550b9a36e46d6cfb20139651b9bb06ebbef2edbe03e514a85.

ASK THE ROOM
What would you need to run this on mainnet?

EXPECTED ANSWER
A bankroll you can lose, limits that match it, an audit of the Move, the same gas measurement on mainnet, and a plan for the admin cap. The code itself does not change.

TRANSITION
Your turn.

REFERENCES
https://day3-dice-arena.vercel.app ; scripts/verify.ts ; scripts/e2e.ts

## 12. Try it now

EXPLAIN
Steps 1 and 2 work for everyone with a laptop or a phone. Steps 3 to 5 need the repo, Node 22 and the Sui CLI on testnet. Faucet: the old scripted faucet API on testnet now answers "CI compatibility is disabled"; the newer one works from code but makes you solve a proof of work, 57 seconds for 1 SUI on a laptop. So take SUI from faucet.sui.io once, and fund your agents from your own wallet with pnpm agents fund.

SHOW / DO
Do step 3 live: pnpm agents new 3, pnpm agents fund 0.3, pnpm agents play 10. The three new players appear on the projector.

ASK THE ROOM
Whose strategy is on top after ten rounds, and is it the best strategy?

EXPECTED ANSWER
Someone is on top; it is almost never because the strategy is better. The edge is the same 3% for everyone. Run it longer and watch the leader change.

TRANSITION
Take home.

REFERENCES
https://day3-dice-arena.vercel.app ; https://github.com/Nuel-osas/day3-dice-arena ; setup/README.md

## 13. Set the agent up once. Check what it writes.

EXPLAIN
Close on the two habits. The agent setup is a one-time cost per project and it pays off on every prompt. The randomness rules are short enough to remember: private entry, generator inside, checks first, nothing after, gas balanced.

SHOW / DO
Leave the repo link and the live arena on screen while people ask questions.

ASK THE ROOM
What game, or what agent, will you build first?

EXPECTED ANSWER
Collect three ideas and say which rule from today each one needs most.

TRANSITION
Questions.

REFERENCES
https://github.com/Nuel-osas/day3-dice-arena ; https://day3-dice-arena.vercel.app
