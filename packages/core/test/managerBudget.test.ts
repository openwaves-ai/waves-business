/** A manager's budget on Home: given out and left add up to it, whatever left the budget. */

import { describe, expect, it } from 'vitest';

import {
  companyEntryFromRow,
  managerBudget,
  poolBalance,
  type CompanyEntryRow,
  type VendorLine,
} from '../src';

let n = 0;
const entry = (row: Partial<CompanyEntryRow> & { entry_kind: string; amount: number }) =>
  companyEntryFromRow({
    id: `e${++n}`,
    group_id: 'g',
    member_id: 'emp',
    currency: 'INR',
    occurred_on: '2026-12-10',
    status: 'approved',
    created_at: '2026-12-10T00:00:00Z',
    funding_manager_id: 'mgr',
    ...row,
  });
const own = (entry_kind: string, amount: number) => entry({ entry_kind, amount, member_id: 'mgr' });
const vendor = (kind: VendorLine['kind'], amount: bigint, fundingManagerId: string | null) =>
  ({
    id: `v${++n}`,
    vendorId: 'v',
    kind,
    amount,
    fundingManagerId,
    status: 'approved',
  }) as VendorLine;

const entries = [own('allocation', 100000), entry({ entry_kind: 'advance', amount: 20000 })];
const show = (
  more: ReturnType<typeof entry>[],
  lines: VendorLine[] = [],
  left: bigint | null = null,
) => {
  const b = managerBudget(poolBalance([...entries, ...more], 'mgr', lines), left);
  expect(b.given + b.left).toBe(b.budget);
  return [b.budget, b.given, b.left];
};

describe('managerBudget', () => {
  it('counts an advance to staff', () => {
    expect(show([])).toEqual([100000n, 20000n, 80000n]);
  });

  it('counts what was paid to a vendor from the budget, and only that', () => {
    const lines = [
      vendor('bill', 60000n, null),
      vendor('payment', 50125n, 'mgr'),
      vendor('advance', 9875n, 'mgr'),
      vendor('payment', 700n, null),
    ];
    expect(show([], lines)).toEqual([100000n, 80000n, 20000n]);
  });

  it('counts the manager own spending', () => {
    expect(show([own('expense', 3000)])).toEqual([100000n, 23000n, 77000n]);
  });

  it('takes off cash that staff returned, and money given back to the owner', () => {
    const back = entry({
      entry_kind: 'reimbursement',
      amount: 5000,
      direction: 'employee_to_company',
    });
    expect(show([back])).toEqual([100000n, 15000n, 85000n]);
    expect(show([own('pool_return', 30000)])).toEqual([70000n, 20000n, 50000n]);
  });

  it('follows the figure of the server, which knows entries this device cannot read', () => {
    expect(show([], [], 65000n)).toEqual([100000n, 35000n, 65000n]);
  });
});
