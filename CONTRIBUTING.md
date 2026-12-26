# Contributing to Waves Business

Thanks for helping. By taking part you agree to the [Code of Conduct](./CODE_OF_CONDUCT.md).
Report security problems as described in [SECURITY.md](./SECURITY.md), not in public issues.

## Setup

You need Node 24+ (see `.nvmrc`) and pnpm 11 (`packageManager` in `package.json`; `corepack enable`
picks it up).

```bash
pnpm install
pnpm typecheck
pnpm lint
pnpm test:core      # money, wages and company rules
pnpm test:app       # phone app
pnpm test:web       # web app
pnpm test:api       # backend client
pnpm test:mcp       # assistant connector
```

None of that needs a backend or an account.

To run the apps you need a Supabase project with the Waves schema. Set one up from the
[Waves repo](https://github.com/dmadan86/waves/blob/main/docs/dev/getting-started.md), then copy
`apps/business/.env.example` to `apps/business/.env` and `apps/business-web/.env.example` to
`apps/business-web/.env.local` and fill in its URL and publishable key. Please don't develop
against the production backend.

## Where a change goes

| Change                                           | Repo                                                                |
| ------------------------------------------------ | ------------------------------------------------------------------- |
| Screens, wording, company logic, connector       | here                                                                |
| Tables, migrations, access rules, edge functions | [`dmadan86/waves`](https://github.com/dmadan86/waves), first        |
| A fix in `packages/*` that Waves has too         | both, see [ADR 0001](docs/adr/0001-separate-repo-shared-backend.md) |

## Good first contributions

- **Translations**: app strings live in `apps/business/src/i18n/` (English, Hindi, Tamil, Arabic).
- **An export layout** for an accounting tool (Tally, QuickBooks, Xero).
- **Tests** for wages, leave and documents in `packages/core/src/company/`.

Bigger ideas are in the [roadmap](./ROADMAP.md). Open an issue before starting one.

## Pull requests

- Work on a branch and open a pull request. Nobody commits straight to `main`.
- One change per PR, with a conventional title (`fix: ...`, `feat: ...`, `docs: ...`).
- Run `pnpm format`, `pnpm lint` and the tests for what you touched. CI must pass before review.
- Add a test next to your change. Money and wage code is tested heavily; match its neighbours.
- Use made-up names, numbers and amounts in tests, examples and screenshots.

## Licence

Waves Business is licensed under the [AGPL-3.0](./LICENSE). By submitting a contribution you agree
it is licensed under the same terms.
