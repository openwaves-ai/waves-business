import { describe, expect, it } from 'vitest';

import { entryPayer, ledgerPayments, ledgerRows, sheetNames } from '../src';

describe('entryPayer', () => {
  it.each([
    ['wages', 'business'],
    ['wage_payment', 'business'],
    ['advance', 'business'],
    ['allocation', 'business'],
    ['expense', 'member'],
    ['allowance', 'member'],
    ['pool_return', 'member'],
    ['advance_writeoff', null],
    ['pool_request', null],
    ['pool_adjustment', null],
  ] as const)('%s is paid by %s', (kind, payer) => {
    expect(entryPayer({ kind, direction: null, paidByCompany: false } as never)).toBe(payer);
  });

  it('a repayment follows its direction, and a business expense is the business', () => {
    const of = (over: object) => entryPayer({ kind: 'reimbursement', ...over } as never);
    expect(of({ direction: 'company_to_employee' })).toBe('business');
    expect(of({ direction: 'employee_to_company' })).toBe('member');
    expect(of({ kind: 'expense', paidByCompany: true })).toBe('business');
  });
});

describe('ledgerRows', () => {
  const doc = {
    docType: 'bill' as const,
    number: null,
    customerName: 'Priya',
    docDate: '2026-12-01',
    totalMinor: 100n,
    payments: [],
    deleted: false,
  };
  const rows = (docs: object[]) =>
    ledgerRows({
      vendors: [],
      lines: [],
      docs: docs as never,
      from: '2026-12-01',
      to: '2026-12-31',
    });

  it('leaves out estimates, deleted bills and other months', () => {
    expect(rows([doc])).toHaveLength(1);
    expect(
      rows([
        { ...doc, docType: 'estimate' },
        { ...doc, deleted: true },
        { ...doc, docDate: '2026-11-30' },
      ]),
    ).toEqual([]);
  });

  it('the payments report has no bills', () => {
    const paid = { ...doc, payments: [{ id: 'p', amountMinor: 5n, paidOn: '2026-12-02' }] };
    expect(ledgerPayments(rows([paid])).map((r) => r.kind)).toEqual(['clientPayment']);
  });
});

it('sheet names are unique, within 31 characters and free of reserved characters', () => {
  const long = 'A very long heading that goes on and on';
  const names = sheetNames([long, long, 'Entries', 'entries', 'a/b:c', '']);
  expect(new Set(names.map((n) => n.toLowerCase())).size).toBe(6);
  for (const n of names) expect(n).toMatch(/^[^\\/?*[\]:]{1,31}$/);
});
