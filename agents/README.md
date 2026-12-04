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

## Strategies

`agents/strategies.ts`. A strategy gets `{ arena, balance, history }` and returns `{ stake, target }` or `null` to stop. `fit()` keeps every bet inside the arena's limits and keeps 0.05 SUI for gas.

| Strategy | Bet |
|---|---|
| `steady` | target 1 (wins 5 in 6), 0.02 SUI flat |
| `coinflip` | target 3 (wins 1 in 2), 0.03 SUI flat |
| `longshot` | target 5 (wins 1 in 6, pays 5.82x), the minimum stake |
| `martingale` | target 3, doubles after every loss, resets after a win, until the arena maximum stops it |
| `mine` | yours to write |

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
