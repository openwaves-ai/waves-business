# ADR 0002: Buying and selling run on cnote; Waves Business is the front end

Status: accepted for the first slice; items under "Still open" need the owner.
Date: 2026-12-26

## Context

The owner has a second product, cnote (`dmadan86/cnote-ec`), a marketplace for businesses: listings,
buyer requirements, lead matching, quotes, orders, ads, escrow, credit and ONDC. The owner wants all
of it available inside Waves Business, on phone, tablet and web.

cnote has its own database, accounts, workers and search. Copying it into the Waves backend would
mean rewriting it and then keeping two versions in step.

## Decision

1. **cnote stays its own service.** Waves Business calls its public API (`/v1`). No cnote tables move
   into the Waves database.
2. **One server function in between.** The `market` function in `dmadan86/waves` holds the company's
   cnote key, encrypted, and makes every call. The apps never see the key.
3. **Results become ordinary Waves records.** An accepted quote is saved as a vendor and a vendor
   order, so receiving, billing and paying work as they already do. Ids are derived from cnote's, so
   saving twice changes nothing.
4. **The owner decides.** Only the owner can connect, ask or accept. A connected assistant cannot.
5. **Off until configured.** The server needs `MARKET_API_URL` and `MARKET_KEY`; the apps need
   `EXPO_PUBLIC_MARKET_ENABLED` and `NEXT_PUBLIC_MARKET_ENABLED`.
6. **No money moves in Waves.** The business pays the seller directly.

## Order of work

| Slice                                                    | State                                       |
| -------------------------------------------------------- | ------------------------------------------- |
| Buy materials: ask, compare quotes, accept               | Built, off                                  |
| Order status both ways (cancelled, dispatched, received) | Next                                        |
| Sell: publish items, receive leads, send quotes          | After that                                  |
| Storefront and buyer search                              | After selling works                         |
| Ads                                                      | Needs a decision on who is billed           |
| Escrow, disputes, credit                                 | Needs a licensed partner and legal          |
| ONDC                                                     | Needs registration as a network participant |

Escrow and credit conflict with "Not planned: moving money" in the [roadmap](../../ROADMAP.md). They
stay out until the owner changes that line with legal advice.

## What we found running cnote locally (2026-12-26)

These need changes in cnote before the feature is switched on:

- **Matching is loose.** With the built-in matcher, requests for cement and sand went to a jute mill,
  an organic food seller and a stationery shop.
- **Requests from a server look fake to it.** It lowers the score with "Posted by a script, not a
  browser" and "No network address". cnote needs a way to mark Waves as a trusted partner. We do not
  pretend to be a browser or pass on people's addresses to get round it.
- **Quantities are whole numbers.** 2.5 tonnes has to be asked for as 2,500 kg.
- **Accepting a lead costs the seller a credit**, so sellers without credits never quote.

## Consequences

- Buying needs a connection. The rest of Vendors still works offline.
- Changing or cancelling the saved order does not tell the seller. The order's note says so; the
  second slice fixes it.
- Item names, quantities, delivery place and date leave Waves when the owner asks for prices, and the
  screen says so. The privacy policy and both store data forms must say it too before release.

## Still open

- A live address for cnote. Its repo does not name one.
- Whether a business signs up to cnote itself or Waves creates the account for it.
