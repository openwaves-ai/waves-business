/**
 * Site spending with vendor bills. The same example, with the same numbers, is
 * tested against `waves_company_project_report` in the Waves repo: change both.
 */
import { describe, expect, it } from 'vitest';

import {
  companyEntryFromRow,
  materialiseVendors,
  projectSpend,
  SyncTable,
  type CompanyEntry,
  type CompanyEntryRow,
  type MirrorState,
  type QueuedMutation,
} from '../src';

const entry = (
  row: Pick<CompanyEntryRow, 'id' | 'entry_kind' | 'amount' | 'occurred_on'> &
    Partial<CompanyEntryRow>,
): CompanyEntry =>
  companyEntryFromRow({
    group_id: 'g',
    member_id: 'emp',
    currency: 'INR',
    status: 'approved',
    created_at: `${row.occurred_on}T00:00:00Z`,
    ...row,
  });

const line = (
  id: string,
  kind: string,
  amount: number,
  occurred_on: string,
  over: Record<string, unknown> = {},
): Record<string, unknown> => ({
  id,
  group_id: 'g',
  vendor_id: 'cement',
  kind,
  amount: String(amount),
  occurred_on,
  status: 'approved',
  created_by: 'owner',
  version: 1,
  created_at: `${occurred_on}T00:00:00Z`,
  ...over,
});

const table = (rows: Record<string, unknown>[]): Record<string, never> =>
  Object.fromEntries(rows.map((r) => [r.id, r])) as Record<string, never>;

const mirror = {
  tables: {
    [SyncTable.CompanyVendors]: table([
      { id: 'cement', group_id: 'g', name: 'Cement shop', added_by: 'owner' },
      {
        id: 'gone',
        group_id: 'g',
        name: 'Removed vendor',
        added_by: 'owner',
        deleted_at: '2026-11-20T00:00:00Z',
      },
    ]),
    [SyncTable.CompanyVendorEntries]: table([
      line('bill', 'bill', 50000, '2026-11-01', { project_id: 'A' }),
      // Its vendor was removed afterwards: the goods were still used.
      line('removed', 'bill', 20000, '2026-11-10', { project_id: 'A', vendor_id: 'gone' }),
      line('siteB', 'bill', 7000, '2026-11-10', { project_id: 'B' }),
      line('noSite', 'bill', 9000, '2026-11-10'),
      line('pending', 'bill', 11000, '2026-11-10', { project_id: 'A', status: 'pending' }),
      line('rejected', 'bill', 13000, '2026-11-10', { project_id: 'A', status: 'rejected' }),
      line('voided', 'bill', 17000, '2026-11-10', {
        project_id: 'A',
        deleted_at: '2026-11-11T00:00:00Z',
      }),
      line('payment', 'payment', 40000, '2026-11-12'),
      line('advance', 'advance', 5000, '2026-11-12'),
    ]),
  },
} as unknown as MirrorState;

const entries = [
  entry({
    id: 'e1',
    entry_kind: 'expense',
    amount: 30000,
    occurred_on: '2026-11-10',
    project_id: 'A',
  }),
];

const lines = (queue: readonly QueuedMutation[] = []) =>
  materialiseVendors(mirror, queue, { groupId: 'g', myMemberId: 'owner', isVendor: false }).lines;

const queued = (seq: number, kind: string, payload: Record<string, unknown>): QueuedMutation =>
  ({
    id: `q${seq}`,
    seq,
    groupId: 'g',
    kind,
    payload,
    clientCreatedAt: '2026-12-02T00:00:00Z',
  }) as unknown as QueuedMutation;

describe('C0593 site spending with vendor bills', () => {
  it('counts approved bills in full, never the payments and advances that settle them', () => {
    const spend = projectSpend(entries, new Map(), lines());
    expect(spend.get('A')).toBe(100000n);
    expect(90000n - spend.get('A')!).toBe(-10000n);
    expect(spend.get('B')).toBe(7000n);
    // The bill without a site belongs to no site.
    expect([...spend.keys()].sort()).toEqual(['A', 'B']);
  });

  it('puts a bill on its own date: from the 2nd of the month', () => {
    const later = <T extends { occurredOn: string }>(rows: readonly T[]): T[] =>
      rows.filter((r) => r.occurredOn >= '2026-11-02');
    expect(projectSpend(later(entries), new Map(), later(lines())).get('A')).toBe(50000n);
  });

  it('a payment that carried a site would still not count', () => {
    const paid = lines().map((l) => (l.kind === 'bill' ? l : { ...l, projectId: 'A' }));
    expect(projectSpend(entries, new Map(), paid).get('A')).toBe(100000n);
  });

  it('follows changes queued offline: an approval, a new bill and a void', () => {
    const approve = queued(1, 'company_vendor_entry.review', {
      entryId: 'pending',
      to: 'approved',
      note: null,
    });
    const approved = projectSpend(entries, new Map(), lines([approve]));
    expect(approved.get('A')).toBe(111000n);
    expect(90000n - approved.get('A')!).toBe(-21000n);

    const after = projectSpend(
      entries,
      new Map(),
      lines([
        approve,
        queued(2, 'company_vendor_entry.create', {
          entryId: 'new',
          vendorId: 'cement',
          kind: 'bill',
          amountMinor: '5000',
          occurredOn: '2026-12-02',
          note: null,
          projectId: 'B',
        }),
        queued(3, 'company_vendor_entry.void', { entryId: 'bill', reason: null }),
      ]),
    );
    expect(after.get('A')).toBe(61000n);
    expect(after.get('B')).toBe(12000n);
  });
});
