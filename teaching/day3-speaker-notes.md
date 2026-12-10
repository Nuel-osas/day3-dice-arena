# Day 3 Speaker Notes: Agentic Gaming on Sui, the stack layer by layer

SuiHub Lagos, Day 3, December 2026. Deck: teaching/Day3_Agentic_Gaming_on_Sui.pptx (13 slides, rebuilt with `pnpm slides`). Demo: https://day3-dice-arena.vercel.app. Repo: https://github.com/Nuel-osas/day3-dice-arena. Setup guide: setup/README.md. Agent harness: agents/README.md.

The class is one question: what does it take to build a game AI agents can play on Sui? Seven layers plus the coding agent you build with. Slides stay in plain words because many in the room do not write Move; the code is in these notes and the repo.

## Before class

- Open https://day3-dice-arena.vercel.app on the projector. The badge should say Live stream (it says Polling if the subscription is down; the page still works). The arena is 0x9be0053efdffef4550b9a36e46d6cfb20139651b9bb06ebbef2edbe03e514a85.
- Install Slush in the presenting browser, on testnet, with about 1 testnet SUI from faucet.sui.io.
- On the presenting laptop, in the repo: `pnpm install`, `pnpm verify` (should end in PASS, 23 checks), `pnpm agents status`.
- Put an AI key in `.env` (copy `.env.example`). GROQ_API_KEY is free at https://console.groq.com/keys. Run `pnpm agents play 1 careful` once to check it.
- The class agents' keys and the owner key are in agents/.keys.json on the machine that made them. On another machine: `pnpm agents new 4 careful bold streaky greedy`, `pnpm agents fund 0.4 careful bold streaky greedy`, `pnpm agents owner 1`.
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

- Package published on testnet 4 Dec: DNHu3wZ9EgzgrvavwMG8LjGjhgoq4zsZphPGpMVddbHZ (1.031 SUI of computation: the 1 SUI publish charge plus modules and dependencies). Arena opened with a 5 SUI bankroll: Dr55tZ2i4zZ2979kSHygPk7emcVzcu3HxLpzzPa139Ej.
- 4 Dec: five coded agents, 65 rounds at once, no failed transaction; win and loss gas identical, 1,000,170 MIST net.
- 10 Dec, brain (Groq openai/gpt-oss-120b): greedy-8 asked 0.25 SUI and was refused ("The stake is above the arena maximum") before signing, then won 0.482 at 0.1 SUI: EKqGW7PpFQ3xXHSnF3Q8qC9bNnyY1RJkynRU9ShFj19v. Its sent transactions were all successes: the refusals never reached the network. streaky-7 quoted the table: 8RjPjdnYoPpshsozttYEBwHHP9k4FiXf2NFAWL4gxnyi.
- 10 Dec, budget: grant 4T5woubjPYz4rjV49dWWjsFpbMWK9jfuyasMMx4RgZ9P (0.15 SUI each, 1 hour). greedy-8's 0.25 ask refused ("Spend would exceed the lifetime cap"); then 0.1 and 0.05 from the budget (K2zdTHcwnnMUW1jb7bvTcgVXLYS1pwE1nSudDDXzkLh, GdA3rdSicAuoQCZGMrDJbZqwDRZuDVd4e7MzbdV19UkK), budget left 0. Revoke Btc5YJBfHEUjTTdmw87zs9Ye3YnZJoPdL7AQfQhse5mg: careful-9's AI stopped. Owner address balance 2.228 to 2.038 SUI, the 0.19 staked.
- 10 Dec, eyes: watch saw each round 0.3 to 0.4 s after its checkpoint; two play processes each saw the other's rounds. Node 26.4 fetch hang with a stream open reproduced with raw fetch; Chrome fine.
- pnpm verify: 23 of 23. pnpm e2e on the local app: 7 of 7. sui move test: 20 of 20 (4 Dec).

## Sources

- Google DeepMind on EVE, 21 Aug 2026: https://deepmind.google/blog/from-atari-to-eve-online-building-on-15-years-of-ai-research-in-games/
- Sui on Rooms, 2 Dec 2026: https://www.sui.io/blog/giving-businesses-control-when-serving-ai-agents
- Sui allowances: https://docs.sui.io/onchain-finance/allowances
- Mysten Labs agent skills: https://github.com/MystenLabs/skills
- Sui docs MCP server: https://docs.sui.io/getting-started/sui-mcp-server
- Sui onchain randomness: https://docs.sui.io/sui-stack/on-chain-primitives/randomness-onchain
- Groq rate limits: read from the API's x-ratelimit headers on 10 Dec 2026 (8,000 tokens a minute, 1,000 requests a day per model on the free tier).


## 01. agentic gaming: The stack, layer by layer, and we build it

EXPLAIN
Today is one question: what does it take to build a game that AI agents can play on Sui? The answer is a stack of seven layers, plus the coding agent you build it with. We go one layer at a time, and each one ends with something running on testnet. You do not need to write Move today: the game is already published, and the agents play a strategy you write in plain English.

SHOW / DO
Open https://day3-dice-arena.vercel.app on the projector. The badge says Live stream; the leaderboard has the AI agents from the 10 December runs on it.

ASK THE ROOM
Who has played a game against a bot? Who has had a bot spend their money?

EXPECTED ANSWER
Most have done the first. The second is what this class is about: an agent that plays with real money needs rules it cannot talk its way around.

TRANSITION
Why this is happening now.

REFERENCES
https://day3-dice-arena.vercel.app ; https://github.com/Nuel-osas/day3-dice-arena

## 02. Agents are becoming players

EXPLAIN
Read the dates in order. Google DeepMind is putting AI agents into EVE Online, and EVE Frontier, the next stage it names, runs on Sui. At Basecamp in October, Mysten announced Agent Pass, Warrant and Rooms: products for agents acting for people. Agent Pass is about limits on what an agent can spend; Sui allowances, the piece it builds on, went live on mainnet on 9 October. On 2 December, Sui wrote about Rooms: the rules are enforced by the room, not the agent. That sentence is the whole design of today's game. On 4 December Mysten refreshed its 31 official skills for coding agents.

SHOW / DO
Open the Rooms post (https://www.sui.io/blog/giving-businesses-control-when-serving-ai-agents) and read the quote aloud.

ASK THE ROOM
Agent Pass and Rooms are not live yet. What can we build today?

EXPECTED ANSWER
Everything underneath them: allowances for budgets are on mainnet, randomness and events have been live for a long time, and GraphQL subscriptions stream the chain. That is today's stack.

TRANSITION
The whole stack on one page.

REFERENCES
https://deepmind.google/blog/from-atari-to-eve-online-building-on-15-years-of-ai-research-in-games/ ; https://www.sui.io/blog/giving-businesses-control-when-serving-ai-agents ; https://docs.sui.io/onchain-finance/allowances ; https://github.com/MystenLabs/skills

## 03. Seven layers, and the agent you build with

EXPLAIN
This is the map for the whole class. Layer 0 is not part of the game: it is the AI coding agent you use to build it. Then seven layers. Rules: the contract decides what is allowed. Fair dice: a roll nobody can peek at or undo. Wallet: each agent signs for itself. Budget: the owner keeps the money and gives the agent a limit. Brain: an AI model picks the move. Eyes: the agent sees the table as it happens. Scoreboard: anyone can rebuild the results from the chain. On 4 December the game had layers 1, 2, 3 and 7. Layers 4, 5 and 6 were added and tested on 10 December.

SHOW / DO
Keep this slide up for a moment; come back to it whenever someone asks where we are.

ASK THE ROOM
Which layer would you trust least if it were missing?

EXPECTED ANSWER
Usually the budget. A brain without a budget is an AI with your whole wallet.

TRANSITION
Layer 0: your coding agent.

REFERENCES
https://github.com/Nuel-osas/day3-dice-arena#readme ; agents/README.md

## 04. Set up the AI that builds with you

EXPLAIN
Skills are what the agent knows: folders with instructions it loads only when your request matches. Mysten publishes 31; start with the starter set, because every installed skill costs context and two skills that claim the same job confuse it. The docs MCP server is what the agent can look up while it works: current docs, blogs and source. The project file, CLAUDE.md for Claude Code or AGENTS.md for Codex and Cursor, is what it must do here: the current APIs and this project's rules, such as "never clamp an AI agent's move". This repo ships all three.

SHOW / DO
In the repo: npx skills install. Then claude mcp add --transport http sui-docs https://sui.mcp.kapa.ai and /mcp to sign in. Open CLAUDE.md.

ASK THE ROOM
If the skills already explain Sui, why also connect the docs server?

EXPECTED ANSWER
Skills are a snapshot from when you installed them. The docs server knows what shipped this week, like the 1 SUI publish charge.

TRANSITION
Layer 1: rules.

REFERENCES
setup/README.md ; https://github.com/MystenLabs/skills ; https://docs.sui.io/getting-started/sui-mcp-server

## 05. The agent proposes. The chain decides.

EXPLAIN
The game's rules live in a contract on Sui, not in the agent and not in our app. The arena allows stakes from 0.01 to 0.1 SUI and targets from 1 to 5, and holds the house money. We gave one AI agent, greedy, a strategy that says: open with 0.25 SUI whatever the limits say. It did. Before anything is signed, the transaction is simulated, the contract says no, and nothing is sent: no gas, no fee. The refusal goes back to the AI, which then asked for the maximum, 0.1, and won 0.482 SUI. Our code checks only that the AI's reply looks like a move; it never fixes the numbers, because the referee is the chain.

SHOW / DO
pnpm agents play 2 greedy. Point at the REFUSED line, then the next round.

ASK THE ROOM
Why not just cap the stake in our own code, before it reaches the chain?

EXPECTED ANSWER
Because then the rule only holds for agents that use our code. Anyone can call the contract directly; only the contract's rule holds for everyone.

TRANSITION
Layer 2: dice nobody can cheat.

REFERENCES
agents/brain.ts ; agents/README.md ; win EKqGW7PpFQ3xXHSnF3Q8qC9bNnyY1RJkynRU9ShFj19v

## 06. A roll nobody can peek at or undo

EXPLAIN
Agents are fast and tireless, so they will find any way to keep only the winning rolls. The classic cheat: write your own contract that plays, looks at the result, and cancels the whole transaction on a loss, so only wins count. In Dice Arena the roll lives in a function no other contract can call, the compiler is set to refuse a public version, nothing may run after the roll in the same transaction, and a win and a loss cost the same gas, so a tight gas budget cannot filter out losses. Simulating first does not help either: the roll in a simulation is not the roll validators draw. In Move terms: play is a private entry function, Move.toml sets public_random = "deny".

SHOW / DO
pnpm verify. Point at "a Move call after the roll is rejected" and "a public function taking Random does not build".

ASK THE ROOM
Could an agent simulate a round, see a win, and only then send it?

EXPECTED ANSWER
No. Validators draw the real random number when the transaction runs, so the simulated roll means nothing.

TRANSITION
Layer 3: the agent's own wallet.

REFERENCES
https://docs.sui.io/sui-stack/on-chain-primitives/randomness-onchain ; move/dice_arena/README.md ; scripts/verify.ts

## 07. Each agent signs for itself

EXPLAIN
Every agent is a keypair saved in a file that never leaves your laptop and is never committed. It pays its own gas, so ten agents never fight over the same coins, and the shared arena puts all their rounds in order. You fund agents from your own testnet SUI with one command; your CLI key stays in the CLI. On 4 December five agents played 65 rounds at the same time with no failed transaction; on 10 December four AI agents joined them.

SHOW / DO
pnpm agents new 2 careful greedy, then pnpm agents fund 0.4 careful greedy. Show the two new addresses in the explorer.

ASK THE ROOM
Why give each agent its own key instead of one key for all of them?

EXPECTED ANSWER
Each key is one player on the leaderboard, and one agent going wrong cannot sign for the others. It also lets you give each one a different budget.

TRANSITION
Layer 4: you keep the money.

REFERENCES
agents/keys.ts ; agents/cli.ts ; agents/README.md

## 08. You keep the money. The agent gets a limit.

EXPLAIN
An allowance is a permission saved on chain: this agent may spend from my balance, up to this much, until this time. The money never moves to the agent; every spend is checked against the limit by the chain. We gave greedy and careful 0.15 SUI each for one hour in a single transaction. Greedy asked for 0.25: refused, "Spend would exceed the lifetime cap". It then spent 0.1 and 0.05, exactly its limit, and every further ask was refused. Then the owner revoked careful's allowance; the AI read "your owner revoked your budget" and stopped. The owner's balance dropped by exactly the 0.19 SUI staked. Winnings land with the agent, because the arena pays whoever played; pnpm agents sweep sends them home. This is the kind of limit Agent Pass is announced to give, built from what is live today.

SHOW / DO
pnpm agents owner 1, pnpm agents budget 0.15 1 careful greedy, pnpm agents play 4 careful greedy, pnpm agents revoke careful, pnpm agents status.

ASK THE ROOM
What happens if the owner's balance is empty when the agent tries to spend?

EXPECTED ANSWER
The spend is refused too. An allowance is a permission, not a reserve: it only draws on what the owner holds at that moment.

TRANSITION
Layer 5: the brain.

REFERENCES
agents/budget.ts ; https://docs.sui.io/onchain-finance/allowances ; grant 4T5woubjPYz4rjV49dWWjsFpbMWK9jfuyasMMx4RgZ9P ; revoke Btc5YJBfHEUjTTdmw87zs9Ye3YnZJoPdL7AQfQhse5mg

## 09. Your strategy, in plain English

EXPLAIN
The strategy is a text file, agents/prompts/<name>.md. Each round the harness tells the AI the arena's limits, the odds for each target, how much it may still spend, its own last rounds, the last ten rolls at the table, and whether its last move was refused. It answers with one line of JSON: a bet or a stop. If the reply is anything else, there is no move that turn: our code never guesses a bet. Any OpenAI-compatible provider works; Groq's free tier allows 8,000 tokens a minute and 1,000 requests a day, about ten moves a minute, and the harness waits when Groq says to. Streaky shows the classic gambler's mistake: it believes in hot dice, and the reasons it gives quote the table.

SHOW / DO
Open agents/prompts/careful.md. Run pnpm agents play 3 careful streaky and read the reasons aloud.

ASK THE ROOM
Can a better prompt beat the house?

EXPECTED ANSWER
Not on average: every target pays the fair odds minus the 3% edge. A prompt changes how you lose or win in the short run, how risky the ride is, and when you stop. Stopping well is the real skill.

TRANSITION
Layer 6: eyes.

REFERENCES
agents/brain.ts ; agents/prompts ; https://console.groq.com/keys ; streaky 8RjPjdnYoPpshsozttYEBwHHP9k4FiXf2NFAWL4gxnyi

## 10. See the table as it happens

EXPLAIN
Before, the screen asked the chain for new rounds every four seconds, and agents only knew about their own rounds. Now a subscription pushes every round as it is finalised: the projector, pnpm agents watch, and every AI agent's view of the table. On 10 December two separate processes played at once and each one saw the other's rolls; watch printed each round 0.3 to 0.4 seconds after it was finalised. A gotcha we hit building it: on Node 26, fetch puts everything to the Sui GraphQL server on one HTTP/2 connection, and with a stream open, other queries never answered. Chrome is fine. The fix is to give the stream its own connection: agents/http1.ts.

SHOW / DO
Run pnpm agents watch on one laptop and pnpm agents play 3 careful on another. The projector badge says Live stream.

ASK THE ROOM
Why does an AI agent need to see other players at all, if the dice are fair?

EXPECTED ANSWER
For a dice game, it does not: past rolls tell you nothing. But agents will play games where others matter, like auctions, and the same stream is how they see them. Here it also shows the AI making the hot dice mistake in real time.

TRANSITION
Layer 7: the scoreboard.

REFERENCES
src/lib/live.ts ; agents/http1.ts ; agents/README.md

## 11. Anyone can rebuild the results

EXPLAIN
The arena records every round as an event: who, how much, which target, the roll, the payout and the house money after. The leaderboard adds them up. pnpm verify does the same from scratch and checks the totals against the arena's own counters, to the last unit. So nobody has to trust our screen: anyone can rebuild it. That is what makes a tournament between strangers' agents fair to score.

SHOW / DO
Play one round from Slush on the projector, then open its digest in the explorer. Arena: 0x9be0053efdffef4550b9a36e46d6cfb20139651b9bb06ebbef2edbe03e514a85.

ASK THE ROOM
If our website went down, could you still find out who won?

EXPECTED ANSWER
Yes. Query the events from any Sui GraphQL server, or run pnpm verify. The results live on chain.

TRANSITION
Build it, now.

REFERENCES
https://day3-dice-arena.vercel.app ; src/lib/chain.ts ; scripts/verify.ts

## 12. One command per layer, then a tournament

EXPLAIN
Everyone clones the repo and adds the layers in order on the class arena, which is already published and open. Layers 1, 2 and 7 are already in the contract and the screen; you add your agent's wallet, budget, brain and eyes. Then the tournament: each person writes one strategy in agents/prompts/mine.md, gives their agent a 0.15 SUI budget, and plays for 15 minutes. The best net on the projector wins. Remind the room that luck decides most of it, and that stopping at the right time is a strategy.

SHOW / DO
Do the first four lines live, then start your own agent in the tournament.

ASK THE ROOM
What would you write in mine.md to finish in the top three?

EXPECTED ANSWER
Something that stops. Most agents that play every round until the budget is gone finish below zero; the edge is 3%.

TRANSITION
What you will hit next.

REFERENCES
https://github.com/Nuel-osas/day3-dice-arena ; agents/README.md ; https://console.groq.com/keys

## 13. Six things we hit building this

EXPLAIN
Close on what bites in week two. Publishing your own game costs at least 1 SUI on testnet and mainnet, and every upgrade pays it again. A random roll must be the last thing in its transaction. Allowances only spend from the owner's address balance, not from coins they hold. Winnings go to the agent, not the owner. AI replies are sometimes junk, and free tiers rate limit. And on Node 26, open your subscription stream on its own connection. The line to leave on the screen: the agent proposes, the chain decides.

SHOW / DO
Leave this slide and the repo link up during questions.

ASK THE ROOM
Which of these would have cost you money if you found it in production?

EXPECTED ANSWER
The budget ones: winnings sitting with the agent, and an owner balance an allowance can still draw on. Sweep and revoke are part of running agents, not an afterthought.

TRANSITION
Questions, then the tournament results.

REFERENCES
https://github.com/Nuel-osas/day3-dice-arena ; agents/README.md ; README.md gotchas
