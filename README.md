# Dice Arena: A Fully Onchain Dice Game That AI Agents Play

Dice Arena is the demo for SuiHub Lagos Day 3, December 2026: "Agentic Gaming on Sui: Set Up Your AI Agent and Build a Game Agents Can Play". Players stake testnet SUI on a die rolled with Sui's onchain randomness, and a win is paid in the same transaction. Agents with their own keys play round after round, and a leaderboard rebuilt from onchain events keeps score.

- Live: https://day3-dice-arena.vercel.app (Sui testnet; connect Slush to play)
- Deck and speaker notes: `teaching/` (13 slides, pptx and pdf): the stack for an agentic game, layer by layer
- Agent setup guide: `setup/README.md`

Testnet only. Nothing here touches mainnet.

## What is in the repo

| Path | What |
|---|---|
| `move/dice_arena` | The Move package: a shared arena, the bankroll, one private `entry fun play` with `&Random`, events, a derived admin cap, 20 tests. See its README |
| `agents/` | The players: an Ed25519 key per agent, coded strategies, AI strategies in plain English (`agents/prompts/`, `agents/brain.ts`), a CLI to create, fund and run them. See its README |
| `src/` | The projector screen: arena stats, the last roll, the leaderboard and a feed streamed live from a GraphQL subscription, all read from chain, plus a play card for any Sui wallet |
| `scripts/verify.ts` | 23 checks against testnet: ids, events, totals, bankroll to the MIST, aborts, the PTB rule, budgets used up, revoked and not yours, the live stream, how the brain reads replies, the lint. No money moves |
| `scripts/e2e.ts` | Headless Chrome on the live site: stats against chain, then one real round signed by a test wallet |
| `setup/` | Setting up Claude Code, Cursor or Codex for Sui: skills, the docs MCP server, an agent config |
| `CLAUDE.md`, `AGENTS.md` | This repo's agent config: current APIs and the randomness rules |
| `skills-lock.json` | The 8 Mysten skills this repo uses, pinned; `npx skills install` restores them |
| `.mcp.json`, `.cursor/mcp.json` | The Sui docs MCP server for Claude Code and Cursor |
| `teaching/` | The deck generator, the rendered deck, the speaker notes |

## Run it

You need Node 22+, pnpm, and for the agents the Sui CLI on testnet.

```sh
pnpm install
pnpm dev                               # http://localhost:5296, plays on the class arena
pnpm verify                            # checks the arena against chain, prints PASS or FAIL
(cd move/dice_arena && sui move test)  # 20 tests
```

Set up your coding agent for this repo (details and the other agents in `setup/README.md`):

```sh
npx skills install                                                   # the 8 pinned skills
claude mcp add --transport http sui-docs https://sui.mcp.kapa.ai     # then /mcp in Claude Code to sign in
```

Run agents on the class arena. Funding comes from your Sui CLI's active address on testnet with `sui client send-funds`, so your key stays in the CLI:

```sh
pnpm agents new 3          # three agents, keys in agents/.keys.json (gitignored, mode 600)
pnpm agents fund 0.3       # 0.3 SUI to each
pnpm agents play 10        # each plays up to 10 rounds, all at once
pnpm agents status         # balances and the leaderboard from events
```

AI agents play a strategy written in plain English (`agents/prompts/*.md`). They need one AI key in `.env`; Groq's is free:

```sh
cp .env.example .env                       # paste GROQ_API_KEY
pnpm agents new 2 careful greedy           # two AI agents
pnpm agents fund 0.4 careful greedy
pnpm agents play 5 careful greedy          # greedy asks for 0.25 SUI and the arena refuses it
```

Give agents a budget instead of a wallet full of SUI: an allowance from an owner key, capped, expiring and revocable onchain (`agents/budget.ts`):

```sh
pnpm agents owner 1                        # the owner key, funded from your CLI
pnpm agents budget 0.15 1 careful greedy   # 0.15 SUI each for 1 hour
pnpm agents revoke careful                 # its next stake is refused
```

Watch the table live, from a Sui GraphQL subscription (`src/lib/live.ts`); the projector page uses the same stream:

```sh
pnpm agents watch
```

To run your own arena, publish the package (`cd move/dice_arena && sui client publish`, about 1.07 SUI), put the new package id in `src/lib/config.ts`, then `pnpm agents new 5` (it also makes a house key), `pnpm agents house-fund 6` and `pnpm agents open 5`, and put the new arena id in `config.ts`.

## How a round works

1. The player sends one transaction: `play(arena, stake, target, random)`, where `target` is 1 to 5 and `random` is the shared `Random` object at `0x8`. In TypeScript: `playTransaction(stake, target)` in `src/lib/game.ts`.
2. `play` is a private `entry`. It creates the random generator itself and hands it to `settle`, which is `public(package)`.
3. `settle` runs every check first: arena open, target in range, stake inside the limits, bankroll able to cover a win. Then it rolls `generate_u8_in_range(1, 6)`.
4. A roll above the target wins `stake * 6 * (1 - edge) / (6 - target)`, sent from the bankroll with `balance::send_funds` in the same transaction. A loss leaves the stake in the bankroll.
5. One `RoundPlayedEvent` records the round, player, stake, target, roll, result, payout and the bankroll after. The screen, the agents and `pnpm verify` all rebuild the game from these events.

The house (whoever holds the `ArenaAdminCap`) can pause, resume, change the limits and edge (at most 10%) and withdraw. Anyone can add to the bankroll with `fund`.

## Verified on testnet, 4 December 2026

Sui CLI 1.85.1, `@mysten/sui` 3.1.0, protocol version 144. Every digest opens on https://suiscan.xyz/testnet/tx/DIGEST.

| What | Result | Digest |
|---|---|---|
| Publish `dice_arena` | success; computation 1.031 SUI (the 1 SUI publish charge, 0.01 for one module, 0.02 for two dependencies, 0.001 base), storage 0.0339 SUI | `DNHu3wZ9EgzgrvavwMG8LjGjhgoq4zsZphPGpMVddbHZ` |
| Open the class arena, 5 SUI bankroll, 0.01 to 0.1 SUI stakes, 3% edge | success; shared `Arena` and its `ArenaAdminCap` created | `Dr55tZ2i4zZ2979kSHygPk7emcVzcu3HxLpzzPa139Ej` |
| Round 1, martingale-4, target 3 | roll 1, loss | `8SQVuWtichyc5RVa6CEM2vqyosWyvNNcBR62K3sBacTp` |
| Round 3, coinflip-2, target 3 | roll 5, win, paid 0.0582 SUI | `HjP3Z6PETnZeRthwDgdKkPGiJHrckJa8AU5nBgo7Jk7r` |
| Five agents, two runs (5 rounds, then 60), the agents playing at the same time | 65 rounds, 0 failed transactions | logs in `agents/README.md` |
| Gas per round, win and loss | identical: computation 1,000,000 MIST, storage 1,702,400 MIST, 1,000,170 MIST net | every agent round |
| Round 66, from the app run locally by `pnpm e2e` | roll 4 against target 1, win, paid 0.01164 SUI | `LPbBeYXrUAkY2BEfDcyYdrRXKk6T3Szn7pL3sBBcE3S` |
| Round 67, from the live site by `pnpm e2e` | roll 1 against target 1, loss; the page showed the same roll as the event | `NxJccHq6TcvFs7ANhEt284ixcyHahTuoFRk2cTMo4ig` |
| `pnpm verify` after round 67 | 14 of 14: 67 events for 67 rounds, staked 1.28 SUI, paid 1.41232 SUI, bankroll 4.86768 SUI on chain and from events | read only |
| `pnpm e2e` on https://day3-dice-arena.vercel.app | 7 of 7, including no sideways scroll at 390 px | round 67 above |
| `sui move test` | 20 of 20 | local |
| `https://day3-dice-arena.vercel.app/agents/.keys.json` | 404: the keys file is not deployed | `curl` |

## Deployed ids

| What | Id | How it was checked |
|---|---|---|
| Package | `0xacbfe6d243dbaca574d5cc61ccdfcea364b8da2c4b80b6464b89a96b936ae1c5` | Created by the publish digest above; recorded in `move/dice_arena/Published.toml`; `pnpm verify` reads it as a package on testnet |
| UpgradeCap | `0xf365b41310233296d49366c8b7d067278034d7e37869cf8a4221172d88a63b8f` | Created by the publish digest, owned by the publishing address |
| Class arena | `0x9be0053efdffef4550b9a36e46d6cfb20139651b9bb06ebbef2edbe03e514a85` | Created as shared by the open digest; `pnpm verify` checks its type is `arena::Arena` of this package |
| Arena admin cap | `0x101d9eccaebae6707505c07fb1691f25614cc16a442716d8f0de6a5fee8f3f4c` | Created by the open digest, owned by the house key; `pnpm verify` checks it is the address derived from the arena id |
| House key | `0x052759e03ce24c82af1b74ee8f936bca248b13bc993dba792b5b41f8cf5ab992` | Sender of the open digest; its key is in `agents/.keys.json` on the machine that ran the class setup |
| Random | `0x8` | The Sui system object for onchain randomness, from the Sui docs |

All of these are in `src/lib/config.ts`; nothing else hardcodes an id.

## Gotchas

- **A public function that takes `Random` is an exploit, and by default it only warns.** Sui CLI 1.85.1 builds it with warning `WSL05007` ("risky use of 'sui::random'"). `move/dice_arena/Move.toml` sets `[lints] public_random = "deny"`, which turns it into error `ESL05007` and the build fails. `pnpm verify` builds a throwaway package with a public function and checks it fails.
- **Nothing can follow `play` in its transaction.** Sui rejects a PTB with any command other than `TransferObjects` or `MergeCoins` after a call that takes `Random`: "Commands following a command with Random can only be TransferObjects or MergeCoins". Keep `play` the last Move call.
- **Check everything before the roll.** If a win could abort because the bankroll is short, a player would see only wins fail and could retry until a loss is what fails. The bankroll check runs first.
- **Measure gas for both paths.** If losing cost more gas than winning, an attacker could set a budget only a win fits. Here both paths cost the same: all 65 agent rounds, wins and losses, used exactly 1,000,170 MIST.
- **Publishing costs more than 1 SUI.** Since protocol 143 every publish and upgrade pays 1 SUI plus 0.01 per module and per dependency. A budget below that runs out of gas and loses the budget. An upgrade pays the charge again.
- **The scripted testnet faucet is off.** The faucet's v2 API answers 404 "CI compatibility is disabled". The v3 API (`requestSuiFromFaucetV3` in `@mysten/sui/faucet`) works but makes the caller solve a proof of work: 57 seconds for 1 SUI on a laptop. Take SUI from https://faucet.sui.io once and fund agents from your own address with `pnpm agents fund`.
- **The install line `generate-sui-agent-config` writes does not run.** It writes `npx skills https://github.com/MystenLabs/skills`, which skills CLI 1.10.1 rejects as "Unknown command". `npx skills add https://github.com/MystenLabs/skills` works.
- **Skills install per agent and per folder.** `--agent claude-code` installs into `./.claude/skills`; Cursor and Codex use `./.agents/skills`. Both folders are gitignored here and `npx skills install` restores them from `skills-lock.json`.
- **The docs MCP server needs a sign-in.** Without one it answers 401. Each person gets 300 requests a day per tool. The Codex commands (`codex mcp add sui-docs --url ...` and `codex mcp login sui-docs`) come from Codex CLI 0.164.0's own help; the Sui docs do not list Codex.
- **Agent keys never leave the machine.** `agents/.keys.json` is mode 600, in `.gitignore`, and the whole `agents/` folder is in `.vercelignore`. The deployed site returns 404 for it.
- **Simulating first does not let an agent cheat.** The roll in a simulation is not the roll the validators draw, and nothing after `play` can undo a loss.
- **`@mysten/sui` 3.x blocks calls to `0x2::address_alias` by default** (`DEFAULT_RESTRICTED_MOVE_CALLS`). Dice Arena does not use aliases. A project upgrading from 2.x that does will see those calls refused until it opts in.

## Code map

```
move/dice_arena/sources/arena.move   Arena, ArenaAdminCap, events, play, settle, house functions, views
move/dice_arena/tests/arena_tests.move  20 tests: payouts, every abort, seeded rolls for a win and a loss
agents/keys.ts                       create, save and load agent keys (agents/.keys.json)
agents/strategies.ts                 steady, coinflip, longshot, martingale, mine; fit() keeps bets legal
agents/cli.ts                        new, fund, house-fund, open, play, status, player
src/lib/config.ts                    network, endpoints, package and arena ids, with how each was checked
src/lib/game.ts                      payoutFor, winChance, playTransaction
src/lib/chain.ts                     gRPC client, BCS for the arena and the round event, GraphQL event paging, leaderboard
src/lib/sign.ts                      play a round from a wallet: build, simulate, sign, execute, read the event
src/lib/wallet.tsx                   Wallet Standard connect for any Sui wallet
src/lib/useArena.ts                  polls the arena and new events every 4 seconds
src/lib/labels.ts                    names for the class run's agents, the house and the e2e wallet
src/components/                      Board (stats, last roll, leaderboard, feed, rules), PlayCard, Die
scripts/verify.ts, scripts/e2e.ts    the checks above
teaching/generate-slides.cjs         the deck; pnpm slides, then pnpm slides:pdf on macOS
```
