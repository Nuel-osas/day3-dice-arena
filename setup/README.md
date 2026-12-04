# Agent Setup: Make Your AI Coding Agent Write Current Sui

The first half of Day 3. Three things, about 20 minutes, in this order:

1. Mysten's official agent skills, so your agent knows current Sui
2. The Sui docs MCP server, so it can look things up instead of guessing
3. An agent config file in your project, so it uses the current APIs every time

Everything below was run on 4 December 2026 with `skills` CLI 1.10.1, Claude Code, and Codex CLI 0.164.0. Every command installs into the project folder you run it in, except where it says global.

## 1. Skills

A skill is a folder with a `SKILL.md` (when to use it, what to do) and reference files. The agent reads the descriptions all the time and loads a skill's body only when your request matches. Mysten Labs publishes 31 for Sui at [github.com/MystenLabs/skills](https://github.com/MystenLabs/skills) (Apache-2.0), updated this week with evals checked against the source.

See them all:

```sh
npx skills add mystenlabs/skills --list
```

| Group | Skills |
|---|---|
| Get started | `sui-overview`, `sui-move`, `sui-move-project` |
| Move | `composable-move-functions`, `modern-move-syntax`, `naming-conventions`, `move-unit-testing`, `sui-object-model`, `sui-build`, `move-security`, `onchain-randomness`, `kiosk` |
| Tooling | `sui-install`, `sui-networks-gas`, `sui-client`, `sui-publish` |
| SDKs and frontend | `sui-sdks`, `ptbs`, `frontend-apps`, `accessing-data`, `sui-ts-sdk-backend`, `generate-sui-agent-config` |
| DeepBook | `deepbook-overview`, `deepbook-sdk`, `deepbook-move`, `deepbook-margin`, `deepbook-predict` |
| Other | `sui-bridge`, `sui-for-ethereum`, `walrus-sites`, `zklogin` |

Install the starter set Mysten recommends, plus what today's game needs:

```sh
# Claude Code: installs into ./.claude/skills
npx skills add mystenlabs/skills \
  --skill sui-overview --skill sui-move --skill sui-move-project \
  --skill onchain-randomness --skill ptbs --skill sui-ts-sdk-backend \
  --skill move-unit-testing --skill frontend-apps \
  --agent claude-code --yes

# Cursor and Codex: installs into ./.agents/skills
npx skills add mystenlabs/skills --skill sui-overview --skill sui-move --skill sui-move-project \
  --skill onchain-randomness --skill ptbs --skill sui-ts-sdk-backend \
  --skill move-unit-testing --skill frontend-apps \
  --agent cursor --agent codex --yes
```

In this repo the list is already pinned in `skills-lock.json` (8 skills, with the commit each came from), so a fresh clone needs one command:

```sh
npx skills install
```

That restored all 8 into `.agents/skills` with links from `.claude/skills` when we tried it. Both folders are gitignored; commit `skills-lock.json`, not the skill files.

Why not `--all`? Mysten's own README warns that installing all 31 "adds real context overhead and can cause trigger collisions": every installed skill's description sits in your agent's context, and two skills that both claim "publishing" or "PTBs" make it pick the wrong one. Start with the starter set and add a skill when you start work it covers.

Two more things to know:

- `-g` installs for your user instead of the project. Leave it off in class.
- The CLI says it plainly at the end: "Review skills before use; they run with full agent permissions." A skill is instructions your agent follows. Only install from sources you trust, and read what you install.

## 2. The Sui docs MCP server

Skills are a snapshot. The MCP server is live: it searches the current Sui docs, blogs, GitHub source and example apps, and caches nothing for longer than a few hours. It gives the agent two tools, `search_sui_knowledge_sources` and `get_sui_knowledge_documents`. From [docs.sui.io/getting-started/sui-mcp-server](https://docs.sui.io/getting-started/sui-mcp-server):

**Claude Code**

```sh
claude mcp add --transport http sui-docs https://sui.mcp.kapa.ai
```

Then start Claude Code, run `/mcp`, and sign in through the browser. That command saves the server for you on this machine. To share it with everyone who clones a project, add `--scope project`, which writes `.mcp.json` in the project; this repo already has one, so Claude Code offers to approve `sui-docs` when you open it here.

**Cursor**: `.cursor/mcp.json` in the project root (this repo has it), then restart Cursor and sign in:

```json
{
  "mcpServers": {
    "sui-docs": { "type": "http", "url": "https://sui.mcp.kapa.ai" }
  }
}
```

**VS Code** (1.102 or later with GitHub Copilot): the same in `.vscode/mcp.json`, with the top-level key `servers` instead of `mcpServers`.

**Codex**: not in the Sui docs; from the Codex CLI's own help (0.164.0). It saves to `~/.codex/config.toml`, for your user:

```sh
codex mcp add sui-docs --url https://sui.mcp.kapa.ai
codex mcp login sui-docs
```

Sign-in is OAuth with Google or GitHub; without it the server answers 401 (we checked). Each person gets 300 searches and 300 document fetches a day. To test it, ask your agent how programmable transaction blocks work on Sui and check that it cites docs.sui.io.

## 3. The agent config: CLAUDE.md or AGENTS.md

Claude Code reads `CLAUDE.md`; Codex, Cursor and most others read `AGENTS.md`. It is the first thing the agent reads in your project, every session. Mysten's `generate-sui-agent-config` skill writes one: install it and ask your agent to "generate a CLAUDE.md for this Sui project". It writes four sections: skills to install, where the SDK's own LLM docs are (`node_modules/@mysten/*/docs/llms-index.md`, which `@mysten/sui` 3.1 ships), the official sources to check instead of guessing, and a legacy-to-current API table.

This repo's [`CLAUDE.md`](../CLAUDE.md) and [`AGENTS.md`](../AGENTS.md) follow that shape and add what only this project knows: the randomness rules, the commands, where ids live, and what never to do.

One thing we fixed: the skill tells the agent to write the install line as `npx skills https://github.com/MystenLabs/skills`. With `skills` CLI 1.10.1 that fails with `Unknown command`. The working forms are `npx skills add mystenlabs/skills` or `npx skills add https://github.com/MystenLabs/skills`. Read what the agent generates before you commit it.

## What a bad setup writes, and what a good one writes

The left column is the legacy code and the randomness mistakes that Mysten's skills (`generate-sui-agent-config`, `onchain-randomness`) tell agents to stop writing; old tutorials are full of them. The right column is what this project uses.

| Without setup | With setup |
|---|---|
| `import { SuiClient } from '@mysten/sui/client'` over JSON-RPC | `new SuiGrpcClient({ network: 'testnet', baseUrl })` from `@mysten/sui/grpc` |
| `new TransactionBlock()`, `tx.pure(6)` | `new Transaction()`, `tx.pure.u8(6)` |
| `result.effects?.status?.status === 'success'` | `(result.Transaction ?? result.FailedTransaction).effects.status.success` |
| `public fun roll(r: &Random, ...)`: a warning anyone can ignore, and a game anyone can rig | `entry fun play(...)`, and `public_random = "deny"` in `Move.toml` so the public version does not build |
| A generator passed in as a parameter | The generator created inside the entry function |
| A loss path that does more work than the win path | Win and loss cost the same gas (measured: 0.001 SUI computation, 0.0017 SUI storage each) |

## Try it in class

With the skills, the MCP server and the config in place, give your agent these and check what comes back:

1. "Add a `play_double` function to `move/dice_arena` that rolls two dice and wins on a total above the target." Check: private `entry`, the generator made inside it, every check before the roll, a test for each abort. If it writes `public fun`, the build stops; ask it why.
2. "Write a new agent strategy in `agents/strategies.ts` that stops after it is up 0.05 SUI." Check: it uses `fit()` and the arena's limits, and it runs with `pnpm agents play 10`.
3. "Show me how to read the leaderboard without this app." Check: it queries `RoundPlayedEvent` over GraphQL, not JSON-RPC.
