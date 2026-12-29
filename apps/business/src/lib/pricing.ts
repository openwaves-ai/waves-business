/**
 * The pure logic behind the paywall: RevenueCat offering → plan cards, and
 * RevenueCat CustomerInfo → tier. No React and no native module, so all of it
 * runs under vitest (test/pricing.test.ts); `lib/purchases.ts` is the thin
 * native half.
 *
 * Tiers: Free and **Pro** (Plus was retired; a Plus subscriber is Pro). Prices are
 * always the store's own `priceString` — Waves never hardcodes what a person is
 * charged (₹79 a month / ₹699 a year in India are configured in the stores, and
 * every other market's price lives there).
 *
 * What the app reads here is for display only. The server decides what a
 * person gets from `subscriptions`, which RevenueCat's webhook writes
 * (supabase/functions/revenuecat-webhook) — see docs/pricing.md.
 */

import { PlanTier, tierFromEntitlementIds } from '@waves/core';

/** The fields of RevenueCat's `CustomerInfo` the app reads. */
export interface CustomerInfoLike {
  readonly entitlements: {
    readonly active: Readonly<
      Record<string, { readonly isActive?: boolean; readonly productIdentifier?: string }>
    >;
  };
}

/** The tier RevenueCat says this phone's account holds. Display only. */
export function tierFromCustomerInfo(info: CustomerInfoLike | null | undefined): PlanTier {
  if (!info) return PlanTier.Free;
  const active = Object.entries(info.entitlements.active)
    .filter(([, entitlement]) => entitlement.isActive !== false)
    .map(([id]) => id);
  return tierFromEntitlementIds(active);
}

/**
 * The store product behind the person's current paid entitlement, if any —
 * Android needs it to turn a change of product into an upgrade of the same
 * subscription rather than a second one.
 */
export function activeProductId(info: CustomerInfoLike | null | undefined): string | null {
  if (!info) return null;
  const active = info.entitlements.active;
  const entitlement = active.pro ?? active.plus;
  const id = entitlement?.productIdentifier;
  return id ? id.split(':')[0]! : null;
}

/**
 * The RevenueCat public SDK key for this platform, or null when the build has
 * none — in which case there is nothing to buy and the paywall stays hidden.
 *
 * A Test Store key (`test_…`) counts only in a development build. The SDK
 * refuses one in a release build: it shows "Wrong API Key" and closes the app.
 * Treating it as no key leaves a release build that picked one up from a local
 * `.env` working, just with nothing to sell.
 */
export function revenueCatApiKey(
  os: string,
  env: { ios?: string | undefined; android?: string | undefined; preview?: string | undefined },
  dev: boolean,
): string | null {
  // A sideloaded preview build is not the store's package, so the store returns no
  // products. Preview builds alone set this Test Store key (test_…) so the paywall
  // can be exercised; store builds never set it.
  const preview = env.preview?.trim();
  if (preview?.startsWith('test_')) return preview;
  const key = os === 'ios' ? env.ios : os === 'android' ? env.android : undefined;
  const trimmed = key?.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('test_') && !dev) return null;
  return trimmed;
}
