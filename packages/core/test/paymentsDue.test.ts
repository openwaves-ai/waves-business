import { describe, expect, it } from 'vitest';

import { paymentsDue } from '../src';

describe('payments due', () => {
  it('counts what vendors are owed as well as people, so every dashboard shows one figure', () => {
    expect(paymentsDue({ owes: 0n, pendingPayments: 0 }, [700000n])).toEqual({
      amount: 700000n,
      count: 1,
    });
    expect(paymentsDue({ owes: 5000n, pendingPayments: 2 }, [300n, 200n])).toEqual({
      amount: 5500n,
      count: 4,
    });
  });
  it('never nets a vendor paid ahead against the others', () => {
    expect(paymentsDue({ owes: 100n, pendingPayments: 1 }, [-900n, 0n])).toEqual({
      amount: 100n,
      count: 1,
    });
  });
});
