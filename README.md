# Waves Business

The business side of [Waves](https://github.com/dmadan86/waves) as its own app: team,
attendance, wages, claims, vendors, clients, bills, tasks and complaints.

It uses the same account, backend and data as Waves. The database schema and edge functions
live in the Waves repo. See [ADR 0001](docs/adr/0001-separate-repo-shared-backend.md).

## Layout

- `apps/business`: phone app (Expo)
- `apps/business-web`: web app (Next.js)
- `apps/agent-mcp`: MCP tools for assistants
- `packages/core`: money, wages, sync and company logic
- `packages/ui`: design system
- `packages/api-client`: typed backend client

## Commands

Needs Node 24 and pnpm 11.

```sh
pnpm install
pnpm typecheck
pnpm test
pnpm business      # Expo dev server
pnpm web           # Next.js dev server
```
