/**
 * The phone's own half of the family rule: a number read in the account or
 * device region, the refusal sentence, and the lock on changing a number. The
 * shared rule (types, invite outcomes, refusal codes, couple cap) is tested in
 * packages/core/test/familyMembers.test.ts.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  familyRefusalText,
  phoneChangeOpensAt,
  PHONE_CHANGE_LOCK_MS,
} from '../src/lib/familyMembers';

const device = vi.hoisted(() => ({ country: 'IN' as string | null }));

vi.mock('@/i18n', () => ({ deviceCountry: () => device.country }));

beforeEach(() => {
  device.country = 'IN';
});

describe('familyRefusalText', () => {
  const strings = { refusalNeedsAccount: 'ACCOUNT', refusalNeedsPhone: 'PHONE' };

  it('gives the sentence, or null for anything else', () => {
    expect(familyRefusalText(new Error('FAMILY_NEEDS_ACCOUNT: x'), strings)).toBe('ACCOUNT');
    expect(familyRefusalText(new Error('FAMILY_NEEDS_PHONE: x'), strings)).toBe('PHONE');
    expect(familyRefusalText(new Error('boom'), strings)).toBeNull();
  });
});

describe('phoneChangeOpensAt', () => {
  it('is a week after the number was confirmed', () => {
    const at = '2026-12-01T00:00:00.000Z';
    expect(phoneChangeOpensAt(at)).toBe(Date.parse(at) + PHONE_CHANGE_LOCK_MS);
  });

  it('is open at once with no confirmation date', () => {
    expect(phoneChangeOpensAt(null)).toBe(0);
  });
});
