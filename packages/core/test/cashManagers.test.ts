import { describe, expect, it } from 'vitest';
import { cashManagers, companyEntryFromRow, type VendorLine } from '../src';

const cash = (manager: string, amount: number) =>
  companyEntryFromRow({
    id: `${manager}${amount}`,
    group_id: 'g',
    member_id: manager,
    entry_kind: 'allocation',
    amount,
    currency: 'INR',
    occurred_on: '2026-12-01',
    status: 'approved',
    created_at: '2026-12-01T00:00:00Z',
  } as never);
const paidVendor = (manager: string, amount: bigint) =>
  ({
    id: 'v1',
    vendorId: 'v',
    kind: 'payment',
    amount,
    occurredOn: '2026-12-02',
    status: 'approved',
    fundingManagerId: manager,
    deleted: false,
  }) as unknown as VendorLine;
const gone = '2026-12-28T00:00:00Z';
const people = [
  { id: 'here', role: 'manager', left_at: null },
  { id: 'holds', role: 'manager', left_at: gone },
  { id: 'square', role: 'manager', left_at: gone },
  { id: 'staff', role: 'member', left_at: null },
];

describe('whose cash the owner sees', () => {
  it('keeps a former manager only while money is with them', () => {
    const entries = [cash('holds', 500), cash('square', 300)];
    expect(cashManagers(people, entries, []).map((m) => m.id)).toEqual(['here', 'holds', 'square']);
    // Paid it all to a vendor: nothing is left with them.
    expect(cashManagers(people, entries, [paidVendor('square', 300n)]).map((m) => m.id)).toEqual([
      'here',
      'holds',
    ]);
  });
});
