# ADR 0001: Waves Business has its own repo and shares the Waves backend

Status: accepted for the repo split; items under "Still open" need the owner. Point 2 is replaced by
[ADR 0003](0003-separate-business-data.md).
Date: 2026-12-22

## Context

The plan of 2026-12-21 proposed building Waves Business inside the `dmadan86/waves` monorepo.
The owner chose a separate repo, `openwaves-ai/waves-business`, with the business code coming
from `dmadan86/waves`.

## Decision

1. **The code starts as a snapshot** of `dmadan86/waves` at commit
   `0cd2fb5b330dd96489e497c1558e518f583d7a61`. Git history was not imported; look there for
   the history before the split.
2. **One backend.** Both apps use the same Supabase project, accounts, tables and row-level
   security. No data moves.
3. **`dmadan86/waves` owns the database.** The schema, migrations, database tests and edge
   functions stay there and are not copied here. A business feature that needs a schema change
   lands there first. Two repos migrating one database would break both apps.
4. **The app has its own identity**: `app.waves.business`, URL scheme `wavesbusiness`. It still
   understands `waves://` links, because the shared backend sends those in pushes.
5. **Business has its own over-the-air updates** (owner decision, 2026-12-29; they were off before,
   because the snapshot pointed at the Waves update server, which would have replaced this app with
   Waves). Self-hosted and signed like those of Waves, but with its own function `business-ota`,
   bucket, signing key, runtime names and secrets. See [ota.md](../ota.md).

6. **Business only.** The app opens on the company list. Groups, personal money, family, rentals,
   vehicles, Ask Waves, encrypted backup and statement import were removed. The web app keeps
   `/c/*`, `/companies`, joining, sign-in and settings. The connector keeps `whoami` and the 12
   company tools.
7. **No widgets, watch apps, App Clip or share target.** Their Waves source was removed on
   2026-12-29; build them for Business from scratch if they are ever wanted.

## Layout

| Here                                                  | Came from        |
| ----------------------------------------------------- | ---------------- |
| `apps/business`                                       | `apps/mobile`    |
| `apps/business-web`                                   | `apps/web`       |
| `apps/agent-mcp`                                      | `apps/agent-mcp` |
| `packages/core`, `packages/ui`, `packages/api-client` | the same paths   |

## Consequences

- `packages/*` now exist in two repos and can drift. Until they are published as versioned
  packages, a fix to shared money, sync or wage logic must be made in both.
- Sync still downloads every group the person belongs to; the app hides the non-company ones.
  Limiting the download needs a scope parameter in the Waves `sync` function.

## Set up before a real build

- Supabase: allow `wavesbusiness://auth` as a redirect URL, or browser sign-in cannot return.
- Firebase: register `app.waves.business` (and `.preview`, `.debug`) and add the config files.
- Apple and Google: register the app id, its app group, iCloud container and extension ids.
- EAS: no builds and no updates there. The Expo project `waves-business` is for notifications only.
  Store builds run on GitHub Actions; see [release.md](../release.md).
- Links: `app.json` and `lib/webUrl.ts` still use `app.wavs.co.in`, so company invites open the
  Waves site. Switch both when `business.openwaves.ai` is live.
- Web: create the hosting project for `apps/business-web` with the same Supabase variables.
- Connector: no tool lists a person's businesses, so an assistant must be given the business id.
  Waves has the same gap.
- Store ids: the App Store links still point at the Waves listing until this app has its own.

## Still open

Pricing, ads, how long both apps run side by side, and how the shared packages are published.
