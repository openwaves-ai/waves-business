<p align="center">
  <img src="apps/business/assets/images/icon.png" width="96" height="96" alt="" />
</p>

<h1 align="center">Waves Business</h1>

<p align="center"><b>Run a small team from your phone:</b> attendance, wages, claims, vendors, clients, bills and tasks.</p>

<p align="center">
  <a href="https://github.com/openwaves-ai/waves-business/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/openwaves-ai/waves-business/actions/workflows/ci.yml/badge.svg?branch=main" /></a>
  <a href="./LICENSE"><img alt="License AGPL-3.0" src="https://img.shields.io/badge/license-AGPL--3.0-0A66C2?style=flat-square&labelColor=1f2328" /></a>
</p>

<p align="center">
  <a href="ROADMAP.md">Roadmap</a> ·
  <a href="CHANGELOG.md">Changelog</a> ·
  <a href="CONTRIBUTING.md">Contributing</a> ·
  <a href="SECURITY.md">Security</a> ·
  <a href="https://github.com/dmadan86/waves">Waves</a>
</p>

Waves Business is the company side of [Waves](https://github.com/dmadan86/waves) as its own app,
for shops, contractors and small teams that run on WhatsApp and a notebook today.

> **Status:** early (0.1.0). Not on the App Store or Google Play yet. See the [roadmap](ROADMAP.md).

## What it does

- **People and attendance.** Present, half day or absent, hours and overtime, leave requests and
  balances, sites and departments.
- **Wages.** Pay by day, hour, piece, week or month. Recover advances, add deductions, pay in part,
  and settle up when someone leaves.
- **Claims and advances.** Staff add expenses with photos; the owner or manager approves. Spending
  limits, mileage and bulk reimbursement.
- **Vendors.** Bills, payments, orders and a running balance. A vendor can have their own login.
- **Clients.** Inquiries, follow-ups, estimates, bills as PDF, and complaint tickets.
- **Work.** Daily tasks with an assignee, due time and photos.
- **Private by role.** An employee sees only their own records and a manager sees their team. The
  database enforces it, not just the screen.
- **Works offline** and syncs later. In English, Hindi, Tamil and Arabic.
- **For AI assistants.** An [MCP connector](apps/agent-mcp/README.md) works inside one business as
  you. The owner can switch it off. It never moves money.

It records payments; it does not make them, and it does not file payroll taxes.

## For developers

A pnpm monorepo. It shares accounts, backend and data with Waves: the database schema and edge
functions live in the Waves repo ([ADR 0001](docs/adr/0001-separate-repo-shared-backend.md)).

| Folder                | What                                 |
| --------------------- | ------------------------------------ |
| `apps/business`       | Phone app (Expo, iOS and Android)    |
| `apps/business-web`   | Web app (Next.js)                    |
| `apps/agent-mcp`      | MCP connector for assistants         |
| `packages/core`       | Money, wages, sync and company logic |
| `packages/ui`         | Design system                        |
| `packages/api-client` | Typed backend client                 |

Needs Node 24 and pnpm 11.

```sh
pnpm install
pnpm typecheck
pnpm test
```

Running the apps needs a backend: see [CONTRIBUTING.md](CONTRIBUTING.md). Then `pnpm business`
starts the phone app and `pnpm web` the web app.

More: [how company expenses work](docs/company-expenses.md) ·
[store readiness](docs/store-readiness.md) · [releasing](docs/release.md) ·
[updates over the air](docs/ota.md)

## How it is built

Waves Business is developed with [Claude Code](https://claude.com/claude-code). A large share of
the code, tests and docs is drafted in its sessions, which start from [`AGENTS.md`](AGENTS.md). The
maintainer decides what is merged and released, and the money and wage rules are held in place by
unit tests.

## Licence

Copyright © 2026 Madan D.

Free software under the [GNU Affero General Public License v3.0](LICENSE). If you run a modified
version as a network service or app, the AGPL requires you to offer its source to your users.
