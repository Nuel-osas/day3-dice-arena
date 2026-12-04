# dice_arena: the Move package

One module, `dice_arena::arena`. A shared `Arena` holds a house bankroll in SUI. A player stakes SUI, picks a target from 1 to 5, and one die is rolled with Sui's onchain randomness. A roll above the target wins, and the bankroll pays the winner in the same transaction.

## A round

```
play(arena, stake: Coin<SUI>, target: u8, random: &Random)      private entry
  checks first:  arena open, target 1..5, min <= stake <= max, bankroll + stake covers a win
  then the roll: generate_u8_in_range(1, 6)
  win  (roll > target): bankroll pays payout_for(stake, target, edge) with balance::send_funds
  lose:                 the stake stays in the bankroll
  emits RoundPlayedEvent { arena_id, round, player, stake, target, roll, won, payout, bankroll }
```

`payout_for(stake, target, edge_bps) = stake * 6 * (10000 - edge_bps) / ((6 - target) * 10000)`, the fair odds minus the house edge. With a 3% edge, a 0.1 SUI stake pays back 0.1164 SUI at target 1 (wins 5 times in 6), 0.194 SUI at target 3 (1 in 2) and 0.582 SUI at target 5 (1 in 6).

| Function | Who | What |
|---|---|---|
| `open(bankroll, min_stake, max_stake, edge_bps)` | anyone | shares a new arena, returns its `ArenaAdminCap` |
| `play(arena, stake, target, random)` | players | one round, private `entry` |
| `fund(arena, coin)` | anyone | adds to the bankroll |
| `withdraw(arena, cap, amount)` | house | takes from the bankroll |
| `set_limits(arena, cap, min, max, edge)` | house | stake limits and edge (at most 10%) |
| `pause` / `resume` | house | `ArenaState::Open` and `ArenaState::Paused` |
| `payout_for`, `bankroll`, `rounds`, `total_staked`, `total_paid`, ... | anyone | views |

The admin cap's id is derived from the arena's id with `derived_object::claim`, so each arena has exactly one cap and `assert_admin` checks it with `derive_address`, no stored id needed.

## Randomness done right

From the `onchain-randomness` skill in [MystenLabs/skills](https://github.com/MystenLabs/skills/tree/main/onchain-randomness) and the [Sui docs](https://docs.sui.io/sui-stack/on-chain-primitives/randomness-onchain):

| Attack | What stops it here |
|---|---|
| Another module wraps the roll and aborts on a loss (composition, abort filtering) | `play` is a private `entry`, so no module can call it. The `public_random` lint is set to `deny` in `Move.toml`, so a public function that takes `Random` does not build |
| Commands after the roll inspect the result and abort | Sui rejects a PTB with anything but `TransferObjects` or `MergeCoins` after a call that takes `Random` |
| A caller reads the generator's state and predicts the roll | The generator is created inside `play` and only passed to `settle`, which is `public(package)` |
| A gas budget that only the winning path fits, so losses run out of gas | The winning path does more work (a split and a `send_funds`) than the losing path, so a budget that covers a win also covers a loss |
| The bankroll cannot pay, so a win aborts and the player keeps re-rolling | Every check, including that the bankroll covers a win, runs before the roll |

### What the lint does (Sui CLI 1.85.1)

A `public fun roll(r: &Random, ...)` builds with a warning by default:

```
warning[WSL05007]: risky use of 'sui::random'
  ┌─ ./sources/bad.move:5:20
  │
5 │ public fun roll(r: &Random, ctx: &mut TxContext): u8 {
  │                    ^^^^^^^ 'public' function 'roll' accepts 'Random' as a parameter
  │
  = Functions that accept 'sui::random::Random' as a parameter might be abused by attackers by inspecting the results of randomness
  = Non-public functions are preferred
  = This warning can be suppressed with '#[allow(lint(public_random))]' applied to the 'module' or module member ('const', 'fun', or 'struct')
```

With `[lints] public_random = "deny"` in `Move.toml`, as this package has, the same code is an error and the build stops:

```
error[ESL05007]: risky use of 'sui::random'
...
Failed to build Move modules: Compilation error.
```

## Tests

```sh
sui move test
```

20 tests: payouts at every target with and without the edge, a seeded win paid from the bankroll, a seeded loss, rounds adding up, stakes at both limits, `open` sharing the arena, the admin controls, and every abort: paused, target 0 and 6, stake one below the minimum and one above the maximum, a bankroll that cannot cover a win, withdrawing too much, another arena's cap, an edge above 10%, bad limits, pausing twice and resuming an open arena. Seed `"a"` rolls a 6 and seed `"e"` rolls a 1 with `random::new_generator_from_seed_for_testing`.

## On testnet

Published 4 December 2026 from the Sui CLI 1.85.1, digest `DNHu3wZ9EgzgrvavwMG8LjGjhgoq4zsZphPGpMVddbHZ`:

| | |
|---|---|
| Package | `0xacbfe6d243dbaca574d5cc61ccdfcea364b8da2c4b80b6464b89a96b936ae1c5` |
| UpgradeCap | `0xf365b41310233296d49366c8b7d067278034d7e37869cf8a4221172d88a63b8f` |
| Computation cost | 1.031 SUI: the 1 SUI publish charge, 0.01 for the one module, 0.02 for the two dependencies (Sui and MoveStdlib), and 0.001, the minimum computation charge |
| Storage cost | 0.0339 SUI |

`Published.toml` records the same ids for the CLI.

### Gas on a win and on a loss, measured

The first 65 rounds on the class arena (5 agents, 4 December 2026) cost exactly the same on both paths: 1,000,000 MIST computation (the minimum), 1,702,400 MIST storage, 1,000,170 MIST net after the rebate. A gas budget cannot tell a winning roll from a losing one. A round that cannot be played (a target of 6, a stake below the minimum) aborts before the roll with the error's text, for example `MoveAbort ... 'ETargetOutOfRange': Pick a target from 1 to 5`.
