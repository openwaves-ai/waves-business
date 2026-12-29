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
      line('bill', 'bill', 500000, '2026-11-10', { project_id: 'A' }),
      line('payment', 'payment', 200000, '2026-11-12'),
      line('advance', 'advance', 50000, '2026-11-12'),
      line('pending', 'bill', 70000, '2026-11-10', { project_id: 'A', status: 'pending' }),
      line('rejected', 'bill', 80000, '2026-11-10', { project_id: 'A', status: 'rejected' }),
      line('voided', 'bill', 90000, '2026-11-10', {
        project_id: 'A',
        deleted_at: '2026-11-11T00:00:00Z',
      }),
      line('removed', 'bill', 25000, '2026-11-15', { project_id: 'A', vendor_id: 'gone' }),
      line('siteB', 'bill', 40000, '2026-11-10', { project_id: 'B' }),
      line('noSite', 'bill', 60000, '2026-11-10'),
      line('december', 'bill', 110000, '2026-12-01', { project_id: 'A' }),
    ]),
  },
} as unknown as MirrorState;

const entries = [
  entry({
    id: 'e1',
    entry_kind: 'expense',
    amount: 100000,
    occurred_on: '2026-11-05',
    project_id: 'A',
  }),
  entry({
    id: 'e2',
    entry_kind: 'wage_payment',
    amount: 300000,
    gross_minor: 300000,
    claims_minor: 0,
    occurred_on: '2026-11-07',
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
    expect(spend.get('A')).toBe(1035000n);
    expect(1000000n - spend.get('A')!).toBe(-35000n);
    expect(spend.get('B')).toBe(40000n);
    // The bill without a site belongs to no site.
    expect([...spend.keys()].sort()).toEqual(['A', 'B']);
  });

  it('puts a bill on its own date: November alone', () => {
    const november = <T extends { occurredOn: string }>(rows: readonly T[]): T[] =>
      rows.filter((r) => r.occurredOn.startsWith('2026-11'));
    const spent = (queue: readonly QueuedMutation[] = []) =>
      projectSpend(november(entries), new Map(), november(lines(queue))).get('A');
    expect(spent()).toBe(925000n);
    const approve = { entryId: 'pending', to: 'approved', note: null };
    expect(spent([queued(1, 'company_vendor_entry.review', approve)])).toBe(995000n);
  });

  it('a payment that carried a site would still not count', () => {
    const paid = lines().map((l) => (l.kind === 'bill' ? l : { ...l, projectId: 'A' }));
    expect(projectSpend(entries, new Map(), paid).get('A')).toBe(1035000n);
  });

  it('follows changes queued offline: a new bill, an approval and a void', () => {
    const after = lines([
      queued(1, 'company_vendor_entry.create', {
        entryId: 'new',
        vendorId: 'cement',
        kind: 'bill',
        amountMinor: '5000',
        occurredOn: '2026-12-02',
        note: null,
        projectId: 'B',
      }),
      queued(2, 'company_vendor_entry.review', { entryId: 'pending', to: 'approved', note: null }),
      queued(3, 'company_vendor_entry.void', { entryId: 'bill', reason: null }),
    ]);
    const spend = projectSpend(entries, new Map(), after);
    expect(spend.get('A')).toBe(1035000n + 70000n - 500000n);
    expect(spend.get('B')).toBe(45000n);
  });
});
