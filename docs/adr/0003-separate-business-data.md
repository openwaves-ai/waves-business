# ADR 0003: Business data is separate from personal Waves

Status: accepted by the owner. Replaces point 2 of [ADR 0001](0001-separate-repo-shared-backend.md)
("accounts, tables and row-level security" are no longer all shared).
Date: 2026-12-28

## Context

Waves and Waves Business use one Supabase project. The company records already had their own tables,
but the business itself and its staff sat in the same tables as personal groups and members. Signing
in to Waves Business also downloaded the person's personal groups, which the app then hid.

The owner wants the same database, with business data clearly apart and personal Waves untouched.

## Decision

1. **Same Supabase project, own schema.** Everything about a business lives in `business`.
2. **Only the account is shared:** profile, sign-in, devices and two-step. Push tokens and mutes are separate per app.
3. **Personal Waves does not change.** No personal table, rule or function is edited. Two triggers on
   `public.profiles` carry a rename or an account deletion to the business side.
4. **Businesses already created in Waves stay in Waves.** Nothing is moved. A "copy to Waves Business"
   option can come later.
5. **Names stay the same inside the schema** (`business.groups` is the list of businesses,
   `business.group_members` the staff), so the tested code carries over.
6. **A test guards the line.** `business-schema.test.ts` in the Waves repo fails if business code names
   a personal table.

## Order of work

1. Database schema and its tests.
2. Server functions: sync, invites, files, notices, receipt reading, buying, export, account
   deletion, storage clean-up and purchases. Business calls must reach only `business`.
3. Phone, web and the assistant connector use `business`, and drop leftover personal code.
4. A full run on the local copy, then on a phone.
5. Live release, after the owner approves: database, "Exposed schemas" setting, server functions, apps.

## Consequences

- Company features now exist twice: in Waves (`public`) and here (`business`). A fix needed in both
  must be made in both until the owner decides what happens to companies inside Waves.
- A person who has a company in Waves will not see it in Waves Business.
- Until step 3 is done the apps still use the shared tables. Do not use Waves Business with real data.
