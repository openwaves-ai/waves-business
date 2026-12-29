/** The balance on a vendor receipt: what was recorded before the payment, whatever date it carries. */

import { describe, expect, it } from 'vitest';

import {
  buildReceipt,
  emptyMirror,
  materialiseVendors,
  pairedAdvanceId,
  reconcile,
  SyncTable,
  vendorBalance,
  type QueuedMutation,
  type SyncChange,
} from '../src';

const PAID = '0b7c0c0e-6a51-4c53-9d3c-1f2e3d4c5b6a';
const EXTRA = pairedAdvanceId(PAID)!;
const vendor = { name: 'Cement Depot' };

type Entry = { id: string; kind: 'bill' | 'payment' | 'advance'; amount: string; on: string };
const early: Entry = { id: 'early', kind: 'advance', amount: '49925', on: '2026-12-29' };
const bill: Entry = { id: 'bill', kind: 'bill', amount: '100050', on: '2026-12-28' };
const payment: Entry = { id: PAID, kind: 'payment', amount: '50125', on: '2026-12-28' };
const extra: Entry = { id: EXTRA, kind: 'advance', amount: '9875', on: '2026-12-28' };
const lateBill: Entry = { id: 'late', kind: 'bill', amount: '70000', on: '2026-12-01' };

/** An entry on the server. PostgREST drops trailing zeros of the fraction. */
const row = (e: Entry, at: string, more: Record<string, unknown> = {}): SyncChange => ({
  table: SyncTable.CompanyVendorEntries,
  groupId: 'g',
  seq: 1,
  row: {
    group_id: 'g',
    deleted_at: null,
    id: e.id,
    vendor_id: 'v',
    kind: e.kind,
    amount: e.amount,
    occurred_on: e.on,
    status: 'approved',
    created_at: `2026-12-29T00:38:23${at}+00:00`,
    receipt_no: e.kind === 'payment' ? 1 : null,
    ...more,
  },
});
/** An entry still on the phone, whose clock is a day behind the server. */
const queued = (seq: number, kind: string, payload: Record<string, unknown>): QueuedMutation =>
  ({
    clientMutationId: `m${seq}`,
    kind,
    groupId: 'g',
    clientCreatedAt: '2026-12-28T00:00:00.000Z',
    payload,
    seq,
    attempts: 0,
    nextAttemptAt: 0,
  }) as unknown as QueuedMutation;
const create = (seq: number, e: Entry) =>
  queued(seq, 'company_vendor_entry.create', {
    entryId: e.id,
    vendorId: 'v',
    kind: e.kind,
    amountMinor: e.amount,
    occurredOn: e.on,
    note: null,
  });

const linesOf = (changes: SyncChange[], queue: QueuedMutation[] = []) =>
  materialiseVendors(
    reconcile(
      emptyMirror(),
      changes.map((c, i) => ({ ...c, seq: i + 1 })),
    ).state,
    queue,
    { groupId: 'g', myMemberId: 'm', isVendor: false },
  ).lines;
const balance = (changes: SyncChange[], queue: QueuedMutation[] = []) => {
  const lines = linesOf(changes, queue);
  return buildReceipt(
    lines.find((l) => l.id === PAID)!,
    vendor,
    lines,
  ).balanceAfter;
};

describe('the balance on a receipt for a payment dated before an existing entry', () => {
  const online = [row(early, ''), row(bill, '.1'), row(payment, '.100205'), row(extra, '.2')];

  it('agrees with the split and with the vendor page, online', () => {
    expect(balance(online)).toBe(-9875n);
    expect(vendorBalance(linesOf(online))).toBe(-9875n);
  });

  it('is the same while everything is still on the phone', () => {
    const queue = [early, bill, payment, extra].map((e, i) => create(i + 1, e));
    expect(balance([], queue)).toBe(-9875n);
  });

  it('is the same with only the older entries saved, whatever the phone clock says', () => {
    expect(balance(online.slice(0, 2), [create(1, payment), create(2, extra)])).toBe(-9875n);
    expect(balance(online.slice(0, 3), [create(2, extra)])).toBe(-9875n);
  });

  it('counts a bill saved at the very same time', () => {
    const same = [early, bill, payment, extra].map((e) => row(e, '.5'));
    expect(balance(same)).toBe(-9875n);
    const next = row({ ...payment, id: 'next', amount: '100' }, '.5', { receipt_no: 2 });
    expect(balance([...same, next])).toBe(-9875n);
  });
});

describe('a receipt already handed over does not change', () => {
  const online = [row(early, ''), row(bill, '.1'), row(payment, '.2'), row(extra, '.3')];

  it('when a bill with an earlier date is added later, online or on the phone', () => {
    expect(balance([...online, row(lateBill, '.4')])).toBe(-9875n);
    expect(balance(online, [create(1, lateBill)])).toBe(-9875n);
    const queue = [early, bill, payment, extra, lateBill].map((e, i) => create(i + 1, e));
    expect(balance([], queue)).toBe(-9875n);
  });

  it('when a vendor bill that was waiting then is confirmed later', () => {
    const waiting = row(lateBill, '.15', { status: 'pending' });
    expect(balance([...online, waiting])).toBe(-9875n);
    const confirm = queued(1, 'company_vendor_entry.review', { entryId: 'late', to: 'approved' });
    expect(balance([...online, waiting], [confirm])).toBe(-9875n);
    const confirmed = row(lateBill, '.15', { reviewed_at: '2026-12-30T09:00:00+00:00' });
    expect(balance([...online, confirmed])).toBe(-9875n);
  });

  it('but a vendor bill confirmed before the payment counts', () => {
    const confirmed = row(lateBill, '', { reviewed_at: '2026-12-29T00:38:23.15+00:00' });
    expect(balance([...online, confirmed])).toBe(60125n);
    const waiting = row(lateBill, '', { status: 'pending' });
    const queue = [
      queued(1, 'company_vendor_entry.review', { entryId: 'late', to: 'approved' }),
      create(2, payment),
      create(3, extra),
    ];
    expect(balance([online[0]!, online[1]!, waiting], queue)).toBe(60125n);
  });
});
