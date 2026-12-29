import { describe, expect, it } from 'vitest';

import { paymentsHero } from '../src/lib/paymentRows';

describe('paymentsHero', () => {
  it('adds vendor dues to pending and is zero with no entries', () => {
    expect(paymentsHero([], ['a'], '2026-11-10', 500n)).toEqual({ paid: 0n, pending: 500n });
  });
});
