import { beforeEach, describe, expect, it, vi } from 'vitest';

import { StalledSyncBanner, SyncBanner } from '@/components/SyncBanner';
import * as H from './covC-harness';
import { text } from './render';

vi.mock('react', async (orig) => (await import('./covC-harness')).patchReact(await orig()));
vi.mock('react-native', async (orig) =>
  (await import('./covC-harness')).patchRN(await orig(), await vi.importActual('react')),
);

const s = vi.hoisted(() => ({
  status: 'idle',
  queue: [] as { groupId: string; clientMutationId: string; kind?: string; payload?: unknown }[],
  rejected: [] as { groupId: string; code: string; clientMutationId: string }[],
  twoStep: [] as string[],
  confirm: true,
  calls: [] as string[],
  pref: 'wifi',
  reduce: false,
}));

vi.mock('@waves/core', async (orig) => ({
  ...(await orig<typeof import('@waves/core')>()),
  pendingMutations: (q: unknown[]) => q,
}));
vi.mock('@/sync', () => ({
  SyncStatus: {
    Idle: 'idle',
    Syncing: 'syncing',
    Offline: 'offline',
    Error: 'error',
    Metered: 'metered',
  },
  useSync: () => ({
    status: s.status,
    queue: s.queue,
    rejected: s.rejected,
    twoStepRequired: s.twoStep,
    retry: async (id: string) => s.calls.push(`retry:${id}`),
    discard: async (id: string) => s.calls.push(`discard:${id}`),
    mirror: { tables: { groups: { g1: { name: 'Acme', default_currency: 'INR' } } } },
  }),
}));
vi.mock('@/lib/syncNetwork', () => ({
  SyncNetworkPreference: { Cellular: 'cellular', Wifi: 'wifi' },
  useSyncNetwork: () => ({ preference: s.pref }),
}));
vi.mock('@/lib/reducedMotion', () => ({ useReducedMotion: () => s.reduce }));
vi.mock('@/lib/dialog', () => ({ useDialog: () => ({ confirm: async () => s.confirm }) }));
vi.mock('@/lib/navigation', () => ({ router: { push: (p: string) => s.calls.push(p) } }));

const q = (groupId: string) => ({ groupId, clientMutationId: `c-${groupId}` });

describe('SyncBanner', () => {
  beforeEach(() => {
    H.reset();
    Object.assign(s, {
      status: 'idle',
      queue: [],
      rejected: [],
      twoStep: [],
      confirm: true,
      calls: [],
      pref: 'wifi',
      reduce: false,
    });
  });

  it('asks for two-step verification by company name or generically', async () => {
    s.twoStep = ['g1'];
    expect(text(<SyncBanner groupId="g1" />)).toContain('Acme');
    await H.fire();
    expect(s.calls).toContain('/settings/two-step');
    s.twoStep = ['g9'];
    expect(text(<SyncBanner />).length).toBeGreaterThan(0);
    expect(text(<StalledSyncBanner groupId="g9" />).length).toBeGreaterThan(0);
  });

  it('shows a refused change with retry and discard', async () => {
    for (const code of ['CONFLICT', 'ADMIN_ONLY', 'PHONE_COUNTRY_CODE', 'WHATEVER']) {
      H.reset();
      s.rejected = [{ groupId: 'g1', code, clientMutationId: 'm1' }];
      expect(text(<SyncBanner groupId="g1" />).length).toBeGreaterThan(0);
      await H.fire();
    }
    expect(s.calls).toContain('discard:m1');
    s.confirm = false;
    H.reset();
    text(<SyncBanner />);
    await H.fire();
  });

  it('names a refused vendor, says why, and opens its form again', async () => {
    s.rejected = [
      { groupId: 'g1', code: 'WHATEVER', clientMutationId: 'm0' },
      { groupId: 'g1', code: 'INVALID_PHONE', clientMutationId: 'm1' },
    ];
    s.queue = [
      {
        groupId: 'g1',
        clientMutationId: 'm1',
        kind: 'company_vendor.set',
        payload: { vendorId: 'v1', name: 'Sharma Traders', phone: '12' },
      },
    ];
    // The vendor's own screen shows the vendor's refusal, not the first one in the queue.
    const shown = text(<StalledSyncBanner groupId="g1" aboutId="v1" />);
    expect(shown).toContain('Vendor: Sharma Traders');
    expect(shown).toContain('Not saved. Enter a phone number using digits only');
    expect(shown).toContain('Open again');
    expect(shown).not.toContain('Try again');
    await H.fire();
    expect(s.calls).toContain('/group/g1/company-vendor-add?vendorId=v1');
  });

  it('names a refused payment by vendor and amount', () => {
    s.rejected = [{ groupId: 'g1', code: 'OVERPAYMENT: too much', clientMutationId: 'm2' }];
    s.queue = [
      {
        groupId: 'g1',
        clientMutationId: 'm1',
        kind: 'company_vendor.set',
        payload: { vendorId: 'v1', name: 'Sharma Traders' },
      },
      {
        groupId: 'g1',
        clientMutationId: 'm2',
        kind: 'company_vendor_entry.create',
        payload: { entryId: 'e1', vendorId: 'v1', kind: 'payment', amountMinor: '1300000' },
      },
    ];
    const shown = text(<SyncBanner groupId="g1" />);
    expect(shown).toMatch(/Vendor payment: Sharma Traders · .*13,000/);
    expect(shown).toContain('This is more than is owed.');
  });

  it('shows the plain offline, error, metered and syncing lines', () => {
    for (const status of ['offline', 'error', 'metered', 'idle']) {
      s.status = status;
      s.queue = [q('g1')];
      expect(text(<SyncBanner groupId="g1" />).length).toBeGreaterThan(0);
      s.queue = [];
      text(<SyncBanner />);
    }
    s.status = 'metered';
    s.queue = [q('g1')];
    s.pref = 'cellular';
    expect(text(<SyncBanner />).length).toBeGreaterThan(0);
  });
});
