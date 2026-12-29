import { describe, expect, it } from 'vitest';

import { computeShares, type GroupUnits } from '@waves/core';
import { editStateFromVersion, splitKindOf, splitParamsFor } from '../src/lib/expenseEdit';
import { SplitKind } from '../src/lib/split';
import type { ExpenseVersionRow } from '../src/data/types';

const UNITS: GroupUnits = {
  sharma: { name: 'Sharma family', members: ['ravi', 'priya', 'anu'], head: 'priya' },
  patel: { name: 'Patel family', members: ['sam', 'meera'] },
};

describe('split by family in the editor', () => {
  const base = {
    weights: {},
    percents: {},
    exacts: {},
    currency: 'INR',
    participants: ['ravi', 'anu', 'zara'],
  };

  it('snapshots the families for equal and custom splits', () => {
    expect(splitParamsFor({ ...base, splitKind: SplitKind.Equal, byFamily: UNITS })).toEqual({
      kind: 'units',
      units: { sharma: ['ravi', 'anu'], zara: ['zara'] },
    });
    expect(splitParamsFor({ ...base, splitKind: SplitKind.Equal, byFamily: null })).toEqual({
      kind: 'equal',
    });
    expect(
      splitParamsFor({
        ...base,
        splitKind: SplitKind.Shares,
        byFamily: UNITS,
        weights: { ravi: '1' },
      }).kind,
    ).toBe('units');
  });

  it('keeps a saved by-family bill’s own composition until the split is touched', () => {
    const saved = { kind: 'units', units: { fam: ['anu', 'ravi'], zara: ['zara'] } } as const;
    const version = {
      amount: '300',
      currency: 'INR',
      description: 'Dinner',
      expense_date: '2026-10-25',
      split_type: 'units',
      split_params: saved,
      payers: [{ member_id: 'zara', amount: '300' }],
      shares: [
        { member_id: 'anu', amount: '75' },
        { member_id: 'ravi', amount: '75' },
        { member_id: 'zara', amount: '150' },
      ],
    } as unknown as ExpenseVersionRow;
    const state = editStateFromVersion(version, null);
    expect(state.splitKind).toBe(SplitKind.Equal);
    expect(state.savedUnits).toEqual(saved);
    // Flag off (no families offered) and families since changed: still the bill's own.
    expect(splitParamsFor({ ...state, byFamily: null })).toEqual(saved);
    expect(splitParamsFor({ ...state, byFamily: UNITS })).toEqual(saved);
    // The split touched: rebuilt from today's families, or per person.
    expect(splitParamsFor({ ...state, savedUnits: null, byFamily: UNITS })).toEqual({
      kind: 'units',
      units: { sharma: ['ravi', 'anu'], zara: ['zara'] },
    });
    expect(splitParamsFor({ ...state, savedUnits: null, byFamily: null })).toEqual({
      kind: 'equal',
    });
  });

  it('reopens a by-family bill as equal and an unknown kind as exact from the saved shares', () => {
    expect(splitKindOf('units')).toBe(SplitKind.Equal);
    expect(splitKindOf('something_new')).toBe(SplitKind.Exact);
    const version = {
      amount: '300',
      currency: 'INR',
      description: 'Dinner',
      expense_date: '2026-10-25',
      split_type: 'something_new',
      split_params: { kind: 'something_new' },
      payers: [{ member_id: 'ravi', amount: '300' }],
      shares: [
        { member_id: 'ravi', amount: '100' },
        { member_id: 'anu', amount: '200' },
      ],
    } as unknown as ExpenseVersionRow;
    const state = editStateFromVersion(version, null);
    expect(state.splitKind).toBe(SplitKind.Exact);
    expect(state.exacts).toEqual({ ravi: '1.00', anu: '2.00' });
    expect(state.participants).toEqual(['ravi', 'anu']);
  });
});

describe('weighted family choices', () => {
  const units: GroupUnits = {
    sharma: { ...UNITS.sharma!, weights: { anu: 0.5 } },
    patel: UNITS.patel!,
  };
  const base = {
    byFamily: units,
    currency: 'INR',
    participants: ['ravi', 'priya', 'anu', 'sam', 'meera'],
    weights: {},
    percents: {},
    exacts: {},
  };

  it('defaults to same per family and lets by-size count a child as half', () => {
    const same = splitParamsFor({ ...base, splitKind: SplitKind.Equal });
    const size = splitParamsFor({ ...base, splitKind: SplitKind.Equal, familyBySize: true });
    expect(same).toMatchObject({ kind: 'units', memberWeights: { anu: 0.5 } });
    expect(size).toMatchObject({ kind: 'units', bySize: true });
    const calculate = (params: typeof same) =>
      computeShares({
        amount: 900n,
        currency: 'INR',
        params,
        participants: base.participants,
        seed: 'bill',
      });
    expect(calculate(same).get('anu')).toBe(90n);
    expect(calculate(size).get('anu')).toBe(100n);
  });

  it.each([SplitKind.Shares, SplitKind.Exact, SplitKind.Percent])(
    'uses family fields for %s and keeps the total exact',
    (splitKind) => {
      const params = splitParamsFor({
        ...base,
        splitKind,
        familyBySize: true,
        weights: { sharma: '2', patel: '1' },
        exacts: { sharma: '6', patel: '3' },
        percents: { sharma: '66.67', patel: '33.33' },
      });
      expect(params.kind).toBe('units');
      const shares = computeShares({
        amount: 900n,
        currency: 'INR',
        params,
        participants: base.participants,
        seed: 'bill',
      });
      expect([...shares.values()].reduce((sum, amount) => sum + amount, 0n)).toBe(900n);
      expect(shares.get('anu')).toBe(120n);
      if (params.kind === 'units') expect(params.bySize).toBeUndefined();
    },
  );

  it.each(['weights', 'exact', 'percent'] as const)(
    'reopens %s with the saved fields and membership',
    (mode) => {
      const snapshot = {
        kind: 'units' as const,
        units: { old: ['ravi', 'anu'] },
        memberWeights: { anu: 0.5 },
        mode,
        ...(mode === 'exact'
          ? { amounts: { old: 300n } }
          : mode === 'percent'
            ? { basisPoints: { old: 10000 } }
            : { weights: { old: 2 } }),
      };
      const state = editStateFromVersion(
        {
          amount: '300',
          currency: 'INR',
          description: 'Dinner',
          expense_date: '2026-10-25',
          split_type: 'units',
          split_params: snapshot,
          payers: [{ member_id: 'ravi', amount: '300' }],
          shares: [
            { member_id: 'ravi', amount: '200' },
            { member_id: 'anu', amount: '100' },
          ],
        } as unknown as ExpenseVersionRow,
        null,
      );
      expect(state.splitKind).toBe(
        mode === 'weights'
          ? SplitKind.Shares
          : mode === 'exact'
            ? SplitKind.Exact
            : SplitKind.Percent,
      );
      expect(splitParamsFor({ ...state, byFamily: units })).toEqual(snapshot);
      expect(
        mode === 'weights'
          ? state.weights.old
          : mode === 'exact'
            ? state.exacts.old
            : state.percents.old,
      ).toBe(mode === 'weights' ? '2' : mode === 'exact' ? '3.00' : '100');
    },
  );
});
