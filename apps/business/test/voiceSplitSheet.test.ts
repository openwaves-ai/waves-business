/**
 * The voice split sheet edits ONE heard expense with the add-expense split logic
 * (`lib/expenseEdit`, `@waves/core`); these pin the shares and checks it shows for a
 * draft, which split a draft keeps, and which expense "Next" moves to.
 */

import { describe, expect, it } from 'vitest';

import { previewShares, splitIssueFor, splitParamsFor } from '@/lib/expenseEdit';
import { SplitKind } from '@/lib/split';

// Every message is its own key, so a test can tell which check spoke.
const STRINGS = new Proxy({}, { get: (_, key) => String(key) }) as never;

const people = ['you', 'joseph', 'vivin', 'salath'];
const base = {
  weights: {},
  percents: {},
  exacts: {},
  participants: people,
  currency: 'INR',
  amount: 50000n,
};

function sheet(splitKind: SplitKind, over: Partial<typeof base> = {}) {
  const state = { ...base, ...over, splitKind };
  const params = splitParamsFor(state);
  return {
    shares: previewShares({
      amount: state.amount,
      currency: 'INR',
      params,
      participants: state.participants,
      seed: 'food',
    }),
    issue: splitIssueFor(state, STRINGS, 'en-IN'),
  };
}
const total = (shares: Map<string, bigint> | null): bigint =>
  [...(shares ?? new Map<string, bigint>()).values()].reduce((a, b) => a + b, 0n);

describe('shares of one draft', () => {
  it('equally: each share is the total over the people', () => {
    const { shares, issue } = sheet(SplitKind.Equal);
    expect([...(shares ?? [])].map(([, v]) => v)).toEqual([12500n, 12500n, 12500n, 12500n]);
    expect(issue).toBeNull();
  });
  it('equally: an odd minor unit lands on somebody and the total holds', () => {
    expect(total(sheet(SplitKind.Equal, { amount: 50001n }).shares)).toBe(50001n);
  });
  it('by amount: must total exactly, and says what is left', () => {
    const exacts = { you: '200', joseph: '100', vivin: '100', salath: '50' };
    expect(sheet(SplitKind.Exact, { exacts }).issue).toBe('paidLeftToAssign');
    expect(sheet(SplitKind.Exact, { exacts: { ...exacts, salath: '300' } }).issue).toBe(
      'paidOverAssigned',
    );
    const ok = sheet(SplitKind.Exact, { exacts: { ...exacts, salath: '100' } });
    expect(ok.issue).toBeNull();
    expect(ok.shares?.get('you')).toBe(20000n);
  });
  it('by percentage: must reach 100', () => {
    const percents = { you: '40', joseph: '30', vivin: '20', salath: '5' };
    expect(sheet(SplitKind.Percent, { percents }).issue).not.toBeNull();
    const ok = sheet(SplitKind.Percent, { percents: { ...percents, salath: '10' } });
    expect(ok.issue).toBeNull();
    expect(ok.shares?.get('you')).toBe(20000n);
    expect(ok.shares?.get('salath')).toBe(5000n);
  });
});
