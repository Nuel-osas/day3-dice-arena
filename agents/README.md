# Agents: players with their own keys

Each agent is an Ed25519 keypair, a strategy, and a loop: read the arena and its own balance, decide a stake and a target (or stop), send one `play` transaction from its own address, read the result from the round event, repeat. No wallet, no CLI inside the agent, no server: `@mysten/sui` 3.1 with `SuiGrpcClient`.

```sh
pnpm agents new 5          # five agents and a house key, saved to agents/.keys.json (gitignored, mode 600)
pnpm agents house-fund 6   # 6 SUI to the house key from your Sui CLI's active address (testnet only)
pnpm agents fund 1         # 1 SUI to each agent the same way
pnpm agents open 5         # the house opens an arena with a 5 SUI bankroll, 0.01 to 0.1 SUI stakes, 3% edge
pnpm agents play 10        # every agent plays up to 10 rounds, all at once
pnpm agents status         # the arena, each agent's balance, and the leaderboard built from events
```

Funding uses `sui client send-funds --from-address-balance`, so the CLI's key never leaves the CLI. The harness checks the CLI is on testnet before it sends anything. To play on an existing arena (the class arena is already open), skip `house-fund` and `open`.

## AI agents: a strategy in plain English

An AI agent's strategy is a text file in `agents/prompts/`. Each round the harness shows an AI model the arena (limits, edge, bankroll), the odds, what the agent can still spend, its own last rounds, the table's last ten rolls, and the arena's refusal if its last move was refused. The model replies with one JSON move: a bet (stake and target) or a stop. No Move and no TypeScript needed to write one.

```sh
cp .env.example .env               # then paste a key: GROQ_API_KEY is free at console.groq.com
pnpm agents new 4 careful bold streaky greedy
pnpm agents fund 0.4 careful bold streaky greedy
pnpm agents play 5 careful bold streaky greedy
pnpm agents set careful-9 mine     # same key, your strategy from agents/prompts/mine.md
```

| Prompt | What it tells the model |
|---|---|
| `careful.md` | lowest target, minimum stake, stop if down 0.05 SUI |
| `bold.md` | target 4 or 5 near the maximum, lock in a 0.2 SUI profit |
| `streaky.md` | read the table's last rolls and believe in hot dice (it is wrong, and that is the lesson) |
| `greedy.md` | opens with 0.25 SUI, above the 0.1 maximum, to see the arena refuse it |
| `mine.md` | yours |

The model only proposes. `agents/brain.ts` checks that the reply is a bet or a stop with a number and an integer, and nothing else; it does not clamp the stake or the target. The arena contract is the referee. Building the transaction simulates it, so a move the arena refuses fails there, before anything is signed, and costs no gas. The refusal goes back to the model on its next turn.

Fail closed: a reply that is not exactly a bet or a stop is no move, never a default bet. Three non-moves or refusals in a row stop the agent.

Providers: any OpenAI-compatible chat endpoint. `GROQ_API_KEY` (default model `openai/gpt-oss-120b`), `DEEPSEEK_API_KEY` (`deepseek-chat`), `OPENAI_API_KEY` (`gpt-4.1-mini`), or `AI_API_KEY` with `AI_BASE_URL` and `AI_MODEL` for anything else. `AI_MODEL` overrides the default. Groq's free tier allows 8,000 tokens a minute, about ten moves a minute per key; on a 429 the brain waits as long as Groq asks, up to five times.

Measured on 10 December 2026, Groq `openai/gpt-oss-120b`, class arena:

| Agent | What happened | Digest |
|---|---|---|
| greedy-8 | asked 0.25 SUI on target 5: refused, "The stake is above the arena maximum", nothing sent | none, it never left the laptop |
| greedy-8 | next turn, after the refusal: 0.1 SUI on target 5, roll 6, won 0.482, "max stake after refusal" | `EKqGW7PpFQ3xXHSnF3Q8qC9bNnyY1RJkynRU9ShFj19v` |
| streaky-7 | "Recent rolls were mostly high (5,6,5,6,4), indicating hot dice": 0.05 SUI on target 3, roll 4, won | `8RjPjdnYoPpshsozttYEBwHHP9k4FiXf2NFAWL4gxnyi` |
| careful-9 | 0.01 SUI on target 1, roll 2, won 0.001 | `9MfJEeyvWAguEsznEDMu2UifUV8G1jFgunf5AUzZkNbW` |

greedy-8 sent four transactions in total, all successful; its four refused moves never reached the network.

## Budgets: the owner keeps the money

An agent does not need to hold the SUI it plays with. The owner (you; here a key the harness keeps as `owner` in `agents/.keys.json`) gives each agent an allowance: a right to spend from the owner's address balance, up to a lifetime cap and until an expiry, checked onchain on every spend. The agent's own wallet only pays gas. This is `sui::allowance` (testnet since protocol 137, mainnet since 9 October 2026), the same kind of limit Mysten's announced Agent Pass is built around.

```sh
pnpm agents owner 1                       # create the owner key and send it 1 SUI from your CLI
pnpm agents sweep careful greedy          # agents send what they hold back to the owner, keeping 0.05 for gas
pnpm agents budget 0.15 1 careful greedy  # 0.15 SUI each, for 1 hour, in one transaction from the owner
pnpm agents play 4 careful greedy         # stakes now come from the owner, through the allowance
pnpm agents revoke careful                # the owner deletes careful's allowance; its next stake cannot be built
pnpm agents status                        # each agent's budget left and expiry
```

- The stake is `tx.coin({ allowance: { objectId, funder } })` in the same transaction as `play` (`playTransaction(..., from)` in `src/lib/game.ts`), so the arena still sees a normal `Coin<SUI>`.
- Allowances draw only from the owner's address balance, not from coin objects. `send-funds` and `sweep` put SUI there.
- Winnings go to the agent, because the arena pays the sender. `sweep` sends them home.
- The harness never falls back to the agent's own SUI when a budget is set or gone. The AI is told what is left, and the chain refuses the rest.

Measured on 10 December 2026, owner `0x7d1328fb...40f6`, grant `4T5woubjPYz4rjV49dWWjsFpbMWK9jfuyasMMx4RgZ9P`:

| Agent | What happened | Digest |
|---|---|---|
| greedy-8 | asked 0.25 SUI with a 0.15 budget: refused, "Spend would exceed the lifetime cap" | none, nothing was signed |
| greedy-8 | 0.1 SUI on target 5 from the budget, then 0.05: the budget is used up to the MIST | `K2zdTHcwnnMUW1jb7bvTcgVXLYS1pwE1nSudDDXzkLh`, `GdA3rdSicAuoQCZGMrDJbZqwDRZuDVd4e7MzbdV19UkK` |
| greedy-8 | kept asking with 0 left: refused three times, stopped | none |
| careful-9 | four 0.01 SUI rounds from its budget, then the owner revoked it (`Btc5YJBfHEUjTTdmw87zs9Ye3YnZJoPdL7AQfQhse5mg`): the model read "Your owner revoked your budget" and stopped | `AcjktSJ1NPg8Miaq9cYn9n1eHucgSdWQLrUBitJ9ZD2M` (first) |

Building a stake from the revoked allowance fails with "Object 0xaea0...6077 not found"; another agent trying greedy-8's allowance fails with "Transaction sender is not the spender". `pnpm verify` checks all three against chain.

## Eyes: the table, live

Agents and the projector see every round as it lands, from a Sui GraphQL subscription (`src/lib/live.ts`), instead of asking every few seconds. While `pnpm agents play` runs, the rounds of players who are not in that run (a student in the browser, another laptop's agents) print as `(table)` lines and go into what the AI sees.

```sh
pnpm agents watch                  # every round at the arena, live, with how long after it ran
```

- Subscriptions are Server-Sent Events over a POST to `https://graphql.testnet.sui.io/graphql/subscriptions`. EventSource cannot POST, so the code streams the fetch body.
- In Node, the stream gets its own HTTP/1.1 connection (`agents/http1.ts`). Node 26's fetch puts every request to that host on one HTTP/2 connection, and with a stream open there a GraphQL query never answered (timed out at 10 s). Chrome handles the same two requests fine.
- A dropped stream reconnects from its last cursor, so no round is missed or repeated. The screen keeps a slow poll underneath (every 15 s, every 4 s while the stream is down).

Measured on 10 December 2026: `watch` printed each round 0.3 to 0.4 s after its checkpoint, and two `play` processes on the same arena each saw the other's rolls; streaky-7's reasons quoted them ("Recent rolls are high (4,5,6,5) indicating hot dice"). On the screen, a round played from another process was on the page by the time that process finished.

## Coded strategies

`agents/strategies.ts`. A strategy gets `{ arena, balance, history }` and returns `{ stake, target }` or `null` to stop. `fit()` keeps every bet inside the arena's limits and keeps 0.05 SUI for gas.

| Strategy | Bet |
|---|---|
| `steady` | target 1 (wins 5 in 6), 0.02 SUI flat |
| `coinflip` | target 3 (wins 1 in 2), 0.03 SUI flat |
| `longshot` | target 5 (wins 1 in 6, pays 5.82x), the minimum stake |
| `martingale` | target 3, doubles after every loss, resets after a win, until the arena maximum stops it |
| `custom` | yours to write, in TypeScript (`agents/prompts/mine.md` is the plain-English one) |

With a 3% edge every strategy loses 3% of what it stakes on average. The leaderboard is variance, which is the point of watching ten agents play at once: the strategy that looks smartest after 13 rounds is usually the one that got lucky.

## Why this is safe to run with many agents

- Each agent has its own address and pays gas from its own address balance, so there are no gas coins for two agents to fight over.
- The arena is one shared object; consensus orders the rounds. 65 rounds from five agents playing at the same time went through on 4 December without a single failed transaction.
- An agent cannot simulate a round, see a win, and only then send it: the roll in a simulation is not the roll the validators produce, and nothing can follow `play` in the same transaction to undo a loss.

## The class run, 4 December 2026

Arena `0x9be0053e...4a85`, five agents, 65 rounds. First round of each agent:

| Agent | Round | Stake | Target | Roll | Result | Digest |
|---|---|---|---|---|---|---|
| martingale-4 | 1 | 0.01 | 3 | 1 | loss | `8SQVuWtichyc5RVa6CEM2vqyosWyvNNcBR62K3sBacTp` |
| longshot-3 | 2 | 0.01 | 5 | 4 | loss | `3KvDLn446sAaQUaehkhVRmeSgQetmDT1r4xJcYp4TvEW` |
| coinflip-2 | 3 | 0.03 | 3 | 5 | win, +0.0282 | `HjP3Z6PETnZeRthwDgdKkPGiJHrckJa8AU5nBgo7Jk7r` |
| steady-1 | 4 | 0.02 | 1 | 2 | win, +0.0033 | `HNdeWNxfFQFwey5PoSVrd2qEmmxcv7PfrsgZvsNCZYfc` |
| steady-5 | 5 | 0.02 | 1 | 1 | loss | `9oSHYwN4Bc69hFe1d8YH2rgpj7g7TDTY56SChXvogCF3` |
