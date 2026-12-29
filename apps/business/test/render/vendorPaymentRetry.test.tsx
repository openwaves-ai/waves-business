// @vitest-environment happy-dom
import { createElement } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import Screen from '@/app/group/[id]/company-vendor-payment';

import { mount, type Mounted } from './covD-mount';
import { clearBody, en, tap } from './covD-F1-util';

const s = vi.hoisted(() => ({
  balance: 300000n,
  failAdvance: true,
  sent: [] as {
    entryId: string;
    kind: string;
    amountMinor: bigint;
    occurredOn: string;
    method: string | null;
    reference: string | null;
  }[],
  replace: vi.fn(),
  toast: vi.fn(),
  ids: 0,
}));

vi.mock('expo-crypto', () => ({ randomUUID: () => `id${(s.ids += 1)}` }));
vi.mock('expo-router', () => ({ useLocalSearchParams: () => ({ id: 'g1', vendorId: 'v1' }) }));
vi.mock('@/components/company/SuspendedBanner', () => ({
  SuspendedGate: (p: { children: unknown }) => p.children,
}));
vi.mock('@/data/companyVendors', async () => {
  const { useMutation } = await import('@tanstack/react-query');
  return {
    useCompanyVendors: () => ({
      currency: 'INR',
      canManage: true,
      vendors: [{ id: 'v1', name: 'Sharma Hardware' }],
      lines: [],
      balances: new Map([['v1', s.balance]]),
    }),
    useAddVendorLine: () =>
      useMutation({
        mutationFn: async (input: (typeof s.sent)[number]) => {
          s.sent.push(input);
          if (input.kind === 'advance' && s.failAdvance) throw new Error('disk full');
          if (input.kind === 'payment') s.balance = 0n;
          return input.entryId;
        },
      }),
  };
});
vi.mock('@/components/company/vendors/forms', () => ({
  PhotoStrip: () => null,
  useLinePhotos: () => ({
    photos: [],
    setPhotos: () => {},
    uploadPhotos: vi.fn(),
    pickPhoto: vi.fn(),
  }),
  validIsoDate: () => true,
  VendorDateField: () => createElement('i', null, 'date-field'),
  VendorField: (p: { label: string; onChange: (v: string) => void }) =>
    createElement('button', { onClick: () => p.onChange('UTR 7') }, `type-${p.label}`),
}));
vi.mock('@waves/ui', async (original) => ({
  ...(await original<object>()),
  AmountField: (p: { onChange: (v: bigint) => void }) =>
    createElement('button', { onClick: () => p.onChange(350000n) }, 'type-3500'),
}));
vi.mock('@/lib/toast', () => ({ useToast: () => ({ show: s.toast }) }));
vi.mock('@/lib/navigation', () => ({
  router: { back: vi.fn(), push: vi.fn(), replace: s.replace },
}));
vi.mock('@/lib/clearance', () => ({ useBottomClearance: () => 0 }));

const v = en.companyVendors;
let view: Mounted;
const open = async () => {
  const client = new QueryClient();
  view = await mount(createElement(QueryClientProvider, { client }, createElement(Screen)));
};

beforeEach(() => {
  s.balance = 300000n;
  s.failAdvance = true;
  s.sent = [];
  vi.clearAllMocks();
});
afterEach(async () => {
  await view.unmount();
  clearBody();
});

describe('vendor payment above what is owed', () => {
  it('locks when only the payment was saved, and retries only the same advance', async () => {
    await open();
    await tap('type-3500');
    await tap(v.recordPayment);
    expect(s.sent.map((p) => [p.kind, p.amountMinor])).toEqual([
      ['payment', 300000n],
      ['advance', 50000n],
    ]);
    expect(s.toast).toHaveBeenCalledWith(expect.any(String), 'negative');
    expect(document.body.textContent).not.toContain('type-3500');
    expect(document.body.textContent).not.toContain('date-field');
    expect(document.body.textContent).toMatch(/3,000.*saved.*500/);

    s.failAdvance = false;
    await tap(/^Save the remaining/);
    expect(s.sent).toHaveLength(3);
    expect(s.sent[2]).toEqual(s.sent[1]);
    expect(s.replace).toHaveBeenCalledWith(
      `/group/g1/company-vendor-receipt?entryId=${s.sent[0]!.entryId}`,
    );
  });

  it('says on both parts how it was paid, and keeps the reference on the payment', async () => {
    s.failAdvance = false;
    await open();
    await tap('type-3500');
    await tap(v.mCash);
    await tap(`type-${v.reference}`);
    await tap(v.recordPayment);
    expect(s.sent.map((p) => [p.kind, p.method, p.reference])).toEqual([
      ['payment', 'cash', 'UTR 7'],
      ['advance', 'cash', null],
    ]);
  });

  it('asks how a pure advance was paid', async () => {
    s.failAdvance = false;
    await open();
    await tap(v.advance);
    await tap('type-3500');
    await tap(v.mCash);
    expect(document.body.textContent).not.toContain(`type-${v.reference}`);
    await tap(v.recordPayment);
    expect(s.sent.map((p) => [p.kind, p.method, p.reference])).toEqual([['advance', 'cash', null]]);
  });

  it('a fresh form uses fresh ids', async () => {
    s.failAdvance = false;
    for (let i = 0; i < 2; i += 1) {
      s.balance = 300000n;
      await open();
      await tap('type-3500');
      await tap(v.recordPayment);
      await view.unmount();
      clearBody();
    }
    expect(new Set(s.sent.map((p) => p.entryId)).size).toBe(4);
  });
});
