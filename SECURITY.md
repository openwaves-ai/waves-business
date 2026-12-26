# Security policy

## Reporting a vulnerability

Please report security problems privately. Do not open a public issue.

- Use GitHub's "Report a vulnerability" button on this repository's Security tab, if it is shown, or
- email hello@openwaves.ai.

We reply within 7 days. There is no bug bounty. If you want credit for the find, tell us and we
will name you in the fix.

## What belongs where

This repo holds the phone app, the web app and the assistant connector. Waves Business shares its
backend with [Waves](https://github.com/dmadan86/waves): the database rules (row-level security)
and edge functions live there. Not sure which one is affected? Report it here and we will route it.

The Supabase publishable key (`sb_publishable_…`) in this repo is public by design. A
`sb_secret_…` or service-role key anywhere in the code or history is a vulnerability: please report it.

## Supported versions

The `main` branch. There is no store release yet.
