# Dice Arena: agent config for Codex, Cursor and other agents (same as CLAUDE.md)

A fully onchain dice game on Sui testnet that AI agents play. Move package in `move/dice_arena`, agent harness in `agents/`, web app in `src/` (Vite, React, TypeScript), checks in `scripts/`. Shared ids live in `src/lib/config.ts`; never hardcode an id anywhere else.

## Sui Development Skills

Install the skills this project uses (the list is in `skills-lock.json`):

```sh
npx skills install
```

To add one: `npx skills add mystenlabs/skills --skill <name>`. Browse all 31: `npx skills add mystenlabs/skills --list`.

## Sui SDK Reference

Every `@mysten/*` package ships LLM documentation in its `docs/` directory. Find it via `docs/llms-index.md` inside `node_modules/@mysten/*/`. Read the index first, then the page.

## Official Resources

When unsure about Move patterns or Sui APIs, consult these sources. Do not guess or extrapolate from other blockchains.

- Sui docs MCP server: https://sui.mcp.kapa.ai (configured in `.mcp.json` and `.cursor/mcp.json`; use it to verify APIs)
- Move Book: https://move-book.com (use https://move-book.com/llms.txt)
- Sui Docs: https://docs.sui.io (use https://docs.sui.io/llms.txt)
- Sui Move examples: https://github.com/MystenLabs/sui/tree/main/examples/move

## Current APIs

This project uses `@mysten/sui` 3.1. Use the current API, never the legacy one.

| Legacy / removed | Use instead |
| --- | --- |
| `@mysten/sui.js` | `@mysten/sui` |
| `@mysten/dapp-kit` (no suffix) | `@mysten/dapp-kit-react` (React) or `@mysten/dapp-kit-core` (everything else); this app talks to wallets over Wallet Standard directly in `src/lib/wallet.tsx` |
| `SuiClient`, `SuiJsonRpcClient` | `SuiGrpcClient` from `@mysten/sui/grpc` |
| `TransactionBlock` | `Transaction` from `@mysten/sui/transactions` |
| `tx.pure('n')` | typed helpers: `tx.pure.u64(n)`, `tx.pure.u8(n)`, `tx.pure.address(a)` |
| `{ transactionBlock: tx }` | `{ transaction: tx }` |
| `result.effects?.status?.status` | `result.Transaction ?? result.FailedTransaction`, then `effects.status.success` |
| `client.getBalance`, `client.getAllBalances` | `client.core.getBalance`, `client.core.listBalances` |
| `client.getOwnedObjects` | `client.core.listOwnedObjects` |
| JSON object content | `include: { content: true }` and parse the BCS (see `src/lib/chain.ts`) |

## Move rules for this project

- Anything that reads `sui::random::Random` is a private `entry` function. `Move.toml` sets `[lints] public_random = "deny"`, so a `public` function taking `Random` or `RandomGenerator` does not build. Do not suppress it.
- Create the generator inside the entry function and pass it only to `public(package)` or private helpers.
- Every check runs before the roll. The winning path must cost at least as much gas as the losing path.
- `play` must stay the last Move call in its transaction: Sui allows only `TransferObjects` or `MergeCoins` after a call that takes `Random`.
- Errors are `#[error(code = N)]` constants with a readable message, grouped by range: state 10-19, validation 20-29, constraint 30-39, reference 50-59.
- Every abort path has an `#[expected_failure]` test; run `sui move test` in `move/dice_arena`.

## Commands

```sh
pnpm dev | pnpm build          # app on http://localhost:5296
pnpm agents <new|set|fund|owner|budget|revoke|sweep|open|play|status|watch|player>   # AI agents read agents/prompts/*.md
pnpm verify                    # checks against testnet, no money moves
pnpm e2e                       # headless Chrome, plays one real round
(cd move/dice_arena && sui move test)
```

## Never

- Print, log or commit a private key or an AI API key. Agent keys live in `agents/.keys.json`, AI keys in `.env` (both gitignored).
- Fall back to an agent's own SUI when its budget (allowance) is set, used up, expired or revoked.
- Clamp or rewrite an AI agent's move in the harness. `agents/brain.ts` checks only the reply's shape; the arena contract enforces the limits.
- Open a GraphQL subscription in Node with plain `fetch`: use `http1Opener` from `agents/http1.ts`, or later GraphQL queries from the same process hang.
- Point anything at mainnet. This project is testnet only.
