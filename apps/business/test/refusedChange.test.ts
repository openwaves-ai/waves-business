import { describe, expect, it } from 'vitest';

import { MutationKind, type MirrorState, type QueuedMutation } from '@waves/core';

import { refusedChange, refusedVendor } from '@/lib/refusedChange';

const mirror = {
  tables: {
    company_vendors: { v1: { name: 'Sharma Traders' } },
    company_vendor_entries: { e1: { vendor_id: 'v1', kind: 'payment', amount: 5000 } },
    company_clients: { c1: { name: 'Priya Homes' } },
    group_members: { m1: { profile: { display_name: 'Ravi' } }, m2: { ghost_name: 'Meena' } },
  },
} as unknown as Pick<MirrorState, 'tables'>;
const change = (kind: string, payload: unknown) => ({ kind, payload, groupId: 'g1' }) as never;

describe('refusedChange', () => {
  it.each([
    ['company_client.set', { name: 'Priya Homes' }, 'client', 'Priya Homes'],
    ['company_work.set', { title: 'Paint', memberId: 'm1' }, 'task', 'Paint'],
    ['company_attendance.set', { memberId: 'm1' }, 'attendance', 'Ravi'],
    ['company_leave.set', { memberId: 'm2' }, 'leave', 'Meena'],
    ['company_doc.save', { clientId: 'c1' }, 'document', 'Priya Homes'],
    ['company.policies_set', {}, 'settings', null],
    ['something.new', {}, null, null],
  ])('%s', (kind, payload, thing, name) => {
    expect(refusedChange(change(kind, payload), mirror)).toMatchObject({ thing, name });
  });

  it('finds the vendor and amount of a line that is only named by its id', () => {
    expect(refusedChange(change('company_vendor_entry.void', { entryId: 'e1' }), mirror)).toEqual({
      thing: 'payment',
      name: 'Sharma Traders',
      amountMinor: 5000n,
    });
  });

  it('gives every company change a name of its own', () => {
    const unnamed = Object.values(MutationKind).filter(
      (kind) => /^company/.test(kind) && refusedChange(change(kind, {}), mirror).thing === null,
    );
    expect(unnamed).toEqual([]);
  });
});

describe('refusedVendor', () => {
  const item = (rejection: unknown) =>
    [
      {
        kind: 'company_vendor.set',
        groupId: 'g1',
        payload: { vendorId: 'v9', name: 'New', phone: '12', category: 'supplier' },
        rejection,
      },
    ] as unknown as QueuedMutation[];

  it('gives back what was typed, only for a refused vendor', () => {
    expect(refusedVendor(item({ code: 'INVALID_PHONE' }), 'g1', 'v9')).toEqual({
      name: 'New',
      phone: '12',
      category: 'supplier',
    });
    expect(refusedVendor(item(null), 'g1', 'v9')).toBeNull();
    expect(refusedVendor(item({}), 'g2', 'v9')).toBeNull();
  });
});
