/** "Paid" is money that went to staff and vendors, advances included, and each amount counts once. */

import { describe, expect, it } from 'vitest';

import {
  buildReimbursementPreview,
  companyEntryFromRow,
  dashboardStats,
  ledgerRows,
  paidOutTotal,
  paidToVendors,
  vendorDashboard,
  type CompanyEntryRow,
  type VendorLine,
} from '../src';

const TODAY = '2026-12-29';
const month = { from: '2026-12-01', to: '2026-12-31' };
let n = 0;
const vendorLine = (kind: VendorLine['kind'], amount: bigint, over: Partial<VendorLine> = {}) =>
  ({
    id: `v${++n}`,
    vendorId: 'depot',
    kind,
    amount,
    occurredOn: '2026-12-28',
    status: 'approved',
    deleted: false,
    createdAt: `2026-12-29T00:00:${String(n).padStart(2, '0')}Z`,
    ...over,
  }) as VendorLine;
const entry = (row: Partial<CompanyEntryRow> & { entry_kind: string; amount: string | number }) =>
  companyEntryFromRow({
    id: `e${++n}`,
    group_id: 'g',
    member_id: 'emp',
    currency: 'INR',
    occurred_on: '2026-12-10',
    status: 'approved',
    created_at: '2026-12-10T00:00:00Z',
    ...row,
  });
const depot = { id: 'depot', name: 'Cement Depot' };
const report = (entries: ReturnType<typeof entry>[], lines: VendorLine[]) =>
  paidOutTotal(entries, ledgerRows({ vendors: [depot], lines, docs: [], ...month }), month);
const screen = (entries: ReturnType<typeof entry>[], lines: VendorLine[]) =>
  dashboardStats(entries, ['emp'], TODAY).paidThisMonth + paidToVendors(lines, TODAY).thisMonth;

// Cement Depot: 13,600.00 handed over, of which 598.00 was more than the bills.
const depotLines = [
  vendorLine('bill', 1250075n),
  vendorLine('payment', 1250075n),
  vendorLine('advance', 49925n),
  vendorLine('bill', 100050n),
  vendorLine('payment', 50125n),
  vendorLine('advance', 9875n),
];

describe('paid to vendors', () => {
  it('counts what was handed over, with the part kept as an advance', () => {
    expect(paidToVendors(depotLines, TODAY).thisMonth).toBe(1360000n);
    expect(vendorDashboard([depot as never], depotLines, TODAY).paidThisMonth).toBe(1360000n);
    expect(report([], depotLines)).toBe(1360000n);
  });

  it('does not count an advance again when a later bill uses it up', () => {
    const later = [...depotLines, vendorLine('bill', 9875n), vendorLine('bill', 40000n)];
    expect(paidToVendors(later, TODAY).thisMonth).toBe(1360000n);
    // The advance went out last month, the bill it covers is from this one.
    const before = [
      vendorLine('advance', 50000n, { occurredOn: '2026-11-20' }),
      vendorLine('bill', 50000n),
    ];
    expect(paidToVendors(before, TODAY)).toEqual({ thisMonth: 0n, lastMonth: 50000n });
  });

  it('leaves out bills, deleted entries and other months', () => {
    const lines = [
      vendorLine('advance', 100n, { deleted: true }),
      vendorLine('advance', 100n, { occurredOn: '2026-10-31' }),
      vendorLine('bill', 100n),
    ];
    expect(paidToVendors(lines, TODAY)).toEqual({ thisMonth: 0n, lastMonth: 0n });
  });
});

describe('paid to staff', () => {
  const advance = entry({ entry_kind: 'advance', amount: 20000 });

  it('counts an advance on the day it is given', () => {
    expect(screen([advance], [])).toBe(20000n);
    expect(report([advance], [])).toBe(20000n);
  });

  it('does not count it again when a wage run takes it back', () => {
    const wage = entry({
      entry_kind: 'wage_payment',
      amount: 40000,
      gross_minor: 60000,
      claims_minor: 0,
      recovery_minor: 20000,
    });
    // 200 in advance and 400 at the wage run: the 600 of wages, not 800.
    expect(screen([advance, wage], [])).toBe(60000n);
    expect(report([advance, wage], [])).toBe(60000n);
  });

  it('does not count it again when a claim is settled against it', () => {
    const claim = entry({ entry_kind: 'expense', amount: 50000, occurred_on: '2026-12-11' });
    const { payoutMinor } = buildReimbursementPreview([advance, claim], {
      memberId: 'emp',
      ids: [claim.id],
    });
    expect(payoutMinor).toBe(30000n);
    const repaid = entry({
      entry_kind: 'reimbursement',
      amount: payoutMinor.toString(),
      direction: 'company_to_employee',
      occurred_on: '2026-12-12',
    });
    expect(screen([advance, claim, repaid], [])).toBe(50000n);
    expect(report([advance, claim, repaid], [])).toBe(50000n);
  });

  it('leaves out what is not approved, returned cash, a manager float and spending', () => {
    const entries = [
      entry({ entry_kind: 'advance', amount: 100, status: 'submitted' }),
      entry({ entry_kind: 'advance', amount: 100, status: 'rejected' }),
      entry({ entry_kind: 'reimbursement', amount: 100, direction: 'employee_to_company' }),
      entry({ entry_kind: 'allocation', amount: 100 }),
      entry({ entry_kind: 'expense', amount: 100 }),
    ];
    expect(screen(entries, [])).toBe(0n);
    expect(report(entries, [])).toBe(0n);
  });
});

it('the report and the screens give the same total', () => {
  const entries = [
    entry({ entry_kind: 'advance', amount: 20000 }),
    entry({ entry_kind: 'wage_payment', amount: 40000, gross_minor: 60000, recovery_minor: 20000 }),
    entry({ entry_kind: 'wages', amount: 7000 }),
    entry({ entry_kind: 'advance', amount: 900, occurred_on: '2026-11-30' }),
  ];
  expect(screen(entries, depotLines)).toBe(1427000n);
  expect(report(entries, depotLines)).toBe(1427000n);
});
