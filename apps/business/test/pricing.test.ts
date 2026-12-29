/**
 * The pure logic behind the paywall: RevenueCat offering → plan cards and
 * CustomerInfo → tier. No React, no store, no native module — see
 * src/lib/pricing.ts.
 */

import { describe, expect, it } from 'vitest';

import { PlanTier } from '@waves/core';

import { activeProductId, revenueCatApiKey, tierFromCustomerInfo } from '../src/lib/pricing';

describe('tierFromCustomerInfo', () => {
  const info = (active: Record<string, { isActive?: boolean; productIdentifier?: string }>) => ({
    entitlements: { active },
  });

  it('is free with nothing active, or no info at all', () => {
    expect(tierFromCustomerInfo(null)).toBe(PlanTier.Free);
    expect(tierFromCustomerInfo(info({}))).toBe(PlanTier.Free);
  });

  it('is Pro for the pro entitlement, and for the retired plus one', () => {
    expect(tierFromCustomerInfo(info({ plus: { isActive: true } }))).toBe(PlanTier.Pro);
    expect(tierFromCustomerInfo(info({ pro: { isActive: true } }))).toBe(PlanTier.Pro);
    expect(tierFromCustomerInfo(info({ plus: { isActive: true }, pro: { isActive: true } }))).toBe(
      PlanTier.Pro,
    );
    expect(tierFromCustomerInfo(info({ pro: { isActive: false } }))).toBe(PlanTier.Free);
  });

  it('names the product behind the active entitlement, without a Play base plan', () => {
    expect(
      activeProductId(info({ plus: { productIdentifier: 'waves_plus_monthly:monthly' } })),
    ).toBe('waves_plus_monthly');
    expect(activeProductId(info({}))).toBeNull();
  });
});

describe('revenueCatApiKey', () => {
  it('uses the platform’s key and treats a blank one as none', () => {
    const env = { ios: 'appl_abc', android: ' goog_xyz ' };
    expect(revenueCatApiKey('ios', env, false)).toBe('appl_abc');
    expect(revenueCatApiKey('android', env, false)).toBe('goog_xyz');
    expect(revenueCatApiKey('web', env, false)).toBeNull();
    expect(revenueCatApiKey('ios', { ios: '  ' }, false)).toBeNull();
    expect(revenueCatApiKey('android', {}, false)).toBeNull();
  });

  it('uses a Test Store key only in a development build', () => {
    const env = { ios: 'test_abc', android: 'test_abc' };
    expect(revenueCatApiKey('ios', env, true)).toBe('test_abc');
    expect(revenueCatApiKey('android', env, false)).toBeNull();
  });

  it('lets a preview build use its own Test Store key, and only a test_ one', () => {
    const env = { ios: 'appl_abc', android: 'goog_xyz', preview: ' test_pre ' };
    expect(revenueCatApiKey('android', env, false)).toBe('test_pre');
    expect(revenueCatApiKey('ios', env, false)).toBe('test_pre');
    // A store key put in the preview slot by mistake is ignored.
    expect(revenueCatApiKey('android', { android: 'goog_xyz', preview: 'goog_other' }, false)).toBe(
      'goog_xyz',
    );
  });
});
