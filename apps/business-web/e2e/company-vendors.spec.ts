import { test, expect } from '@playwright/test';

import {
  EMP_MEMBER,
  EMP_PROFILE,
  GROUP,
  OWNER_MEMBER,
  OWNER_PROFILE,
  change,
  companyGroup,
  entry,
  member,
  mockBackend,
  ownerMirror,
  people,
  signInAs,
} from './support/company';

const VENDOR = 'dddddddd-0000-4000-8000-000000000001';
const vendor = () =>
  change('company_vendors', {
    id: VENDOR,
    name: 'Sharma Hardware',
    phone: null,
    category: null,
    added_by: OWNER_MEMBER,
    member_id: null,
    version: 1,
    deleted_at: null,
  });
const line = (id: string, kind: string, amount: string, over: Record<string, unknown> = {}) =>
  change('company_vendor_entries', {
    id,
    vendor_id: VENDOR,
    kind,
    amount,
    occurred_on: '2026-11-01',
    note: null,
    status: 'approved',
    created_by: OWNER_MEMBER,
    funding_manager_id: null,
    version: 1,
    deleted_at: null,
    ...over,
  });
const mirror = () => [
  ...ownerMirror(),
  vendor(),
  line('dddddddd-0000-4000-8000-0000000000a1', 'bill', '500000'),
  line('dddddddd-0000-4000-8000-0000000000a2', 'payment', '200000'),
];

test.describe('company vendors slice (fixtures, no real account)', () => {
  test('vendor ledger shows the outstanding balance (bill minus payment)', async ({ page }) => {
    await signInAs(page, OWNER_PROFILE);
    await mockBackend(page, { changes: mirror(), rpc: { waves_company_people: people } });
    await page.goto(`/c/${GROUP}/vendors/${VENDOR}`);
    await expect(page.getByText('Sharma Hardware').first()).toBeVisible();
    await expect(page.getByText(/3,000/).first()).toBeVisible(); // 5,000 billed - 2,000 paid
  });

  test('record payment sends company_vendor_entry.create', async ({ page }) => {
    await signInAs(page, OWNER_PROFILE);
    const backend = await mockBackend(page, {
      changes: mirror(),
      rpc: { waves_company_people: people },
    });
    await page.goto(`/c/${GROUP}/vendors/${VENDOR}/pay`);
    await page.getByLabel(/^amount/i).fill('1250.50');
    await page.getByRole('button', { name: /^cash$/i }).click();
    await page.getByRole('button', { name: /^record payment$/i }).click();
    await expect.poll(() => backend.mutations.length).toBe(1);
    const [m] = backend.mutations;
    expect(m.kind).toBe('company_vendor_entry.create');
    expect(m.payload).toMatchObject({
      vendorId: VENDOR,
      kind: 'payment',
      amountMinor: '125050',
      method: 'cash',
    });
    await page.waitForURL(new RegExp(`/vendors/${VENDOR}/receipt/`));
  });

  test('paying more than is owed sends the rest as an advance', async ({ page }) => {
    await signInAs(page, OWNER_PROFILE);
    const backend = await mockBackend(page, {
      changes: mirror(),
      rpc: { waves_company_people: people },
    });
    await page.goto(`/c/${GROUP}/vendors/${VENDOR}/pay`);
    await page.getByLabel(/^amount/i).fill('3500'); // 3,000 is owed
    await page.getByRole('button', { name: /^cash$/i }).click();
    await page.getByLabel(/^reference/i).fill('UTR 7');
    await page.getByRole('button', { name: /^record payment$/i }).click();
    await expect.poll(() => backend.mutations.length).toBe(2);
    // The server takes a reference on the payment only.
    expect(
      backend.mutations.map(({ payload: p }) => [p.kind, p.amountMinor, p.method, p.reference]),
    ).toEqual([
      ['payment', '300000', 'cash', 'UTR 7'],
      ['advance', '50000', 'cash', null],
    ]);
    expect(backend.mutations[0].payload.entryId).not.toBe(backend.mutations[1].payload.entryId);
  });

  test('payment saved but advance failed: the form locks and a retry sends only the advance', async ({
    page,
  }) => {
    let failing = true;
    await signInAs(page, OWNER_PROFILE);
    const backend = await mockBackend(page, {
      changes: mirror(),
      rpc: { waves_company_people: people },
      fail: (m) => (failing && m.payload.kind === 'advance' ? 'rejected' : undefined),
      // The saved payment comes back, so the balance is zero by the time of the retry.
      onMutation: (m) =>
        m.payload.kind === 'payment'
          ? [line(m.payload.entryId, 'payment', m.payload.amountMinor)]
          : [],
    });
    await page.goto(`/c/${GROUP}/vendors/${VENDOR}/pay`);
    await page.getByLabel(/^amount/i).fill('3500'); // 3,000 is owed
    await page.getByRole('button', { name: /^record payment$/i }).click();

    await expect(page.getByRole('status').filter({ hasText: /3,000.*saved.*500/ })).toBeVisible();
    await expect(page.getByLabel(/^amount/i)).toHaveCount(0);
    await expect(page.getByLabel(/^date/i)).toHaveCount(0);
    await expect(page.getByRole('button', { name: /^(payment|advance|cash)$/i })).toHaveCount(0);

    failing = false;
    await page.getByRole('button', { name: /^save the remaining/i }).click();
    await page.waitForURL(new RegExp(`/vendors/${VENDOR}/receipt/`));
    const sent = backend.mutations.map((m) => m.payload);
    expect(sent.map((p) => [p.kind, p.amountMinor])).toEqual([
      ['payment', '300000'],
      ['advance', '50000'],
      ['advance', '50000'],
    ]);
    expect(sent[2]).toEqual(sent[1]);
    expect(sent[1].entryId).not.toBe(sent[0].entryId);

    backend.push(mirror());
    await page.goto(`/c/${GROUP}/vendors/${VENDOR}/pay`);
    await page.getByLabel(/^amount/i).fill('10');
    await page.getByRole('button', { name: /^record payment$/i }).click();
    await expect.poll(() => backend.mutations.length).toBe(4);
    expect(sent.map((p) => p.entryId)).not.toContain(backend.mutations[3].payload.entryId);
  });

  test('last payment shows all that was handed over, as the receipt does', async ({ page }) => {
    await signInAs(page, OWNER_PROFILE);
    const paid = 'dddddddd-0000-4000-8000-0000000000b2';
    const rows = () => [
      ...ownerMirror(),
      vendor(),
      line('dddddddd-0000-4000-8000-0000000000b1', 'bill', '50125'),
      line(paid, 'payment', '50125'),
      line('dddddddd-0000-4000-8000-0000000000b3', 'advance', '9875'),
    ];
    const backend = await mockBackend(page, {
      changes: rows(),
      rpc: { waves_company_people: people },
    });
    await page.goto(`/c/${GROUP}/vendors/${VENDOR}`);
    await expect(page.getByText(/^Last payment: ₹600(\.00)? /)).toBeVisible();
    backend.push(rows());
    await page.goto(`/c/${GROUP}/vendors/${VENDOR}/receipt/${paid}`);
    await expect(page.getByText(/₹600(\.00)?$/).first()).toBeVisible();
  });

  test('a manager home: given out and left add up to the budget', async ({ page }) => {
    const manager = 'aaaaaaaa-0000-4000-8000-000000000003';
    const funded = {
      status: 'approved',
      funding_manager_id: manager,
      created_by: manager,
    };
    await signInAs(page, EMP_PROFILE);
    await mockBackend(page, {
      changes: [
        companyGroup(),
        member(OWNER_MEMBER, OWNER_PROFILE, 'Owner', 'admin'),
        member(manager, EMP_PROFILE, 'Mo Manager', 'manager'),
        member(EMP_MEMBER, '44444444-4444-4444-8444-444444444444', 'Asha', 'member', {
          manager_id: manager,
        }),
        entry({
          entry_kind: 'allocation',
          status: 'approved',
          member_id: manager,
          amount: '100000',
        }),
        entry({ entry_kind: 'advance', member_id: EMP_MEMBER, amount: '20000', ...funded }),
        entry({
          entry_kind: 'reimbursement',
          direction: 'employee_to_company',
          member_id: EMP_MEMBER,
          amount: '5000',
          ...funded,
        }),
        change('company_vendors', {
          id: VENDOR,
          name: 'Sharma Hardware',
          added_by: manager,
          version: 1,
          deleted_at: null,
        }),
        line('dddddddd-0000-4000-8000-0000000000c2', 'payment', '50125', funded),
        line('dddddddd-0000-4000-8000-0000000000c3', 'advance', '9875', funded),
      ],
      rpc: { waves_company_people: people },
    });
    await page.goto(`/c/${GROUP}`);
    // 1,000 given to spend; 200 to staff, 600 to the vendor, 50 came back.
    await expect(page.getByText(/₹750(\.00)? · .*₹250(\.00)?$/)).toBeVisible();
  });
});
