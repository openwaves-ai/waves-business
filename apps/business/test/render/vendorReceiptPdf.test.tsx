import { describe, expect, it, vi } from 'vitest';

import type { VendorReceipt } from '@waves/core';

import { renderReceiptHtml } from '@/lib/vendorPdf';

// Native parts the HTML does not need.
vi.mock('expo-file-system', () => ({}));
vi.mock('expo-sharing', () => ({}));
vi.mock('@/lib/print', () => ({}));

const render = (r: VendorReceipt): string =>
  renderReceiptHtml(r, 'Acme', { ...labels, methods: { bank: 'Bank' } }, f);

/** 13,000 handed over against 12,500.75 owed: the printed receipt says all three figures. */
const receipt: VendorReceipt = {
  receiptNo: 7,
  vendorName: 'Sharma Traders',
  date: '2026-12-29',
  amount: 1250075n,
  advance: 49925n,
  total: 1300000n,
  method: 'bank',
  reference: null,
  note: null,
  balanceAfter: -49925n,
  received: false,
  disputed: false,
  disputeNote: null,
  pending: false,
};
const labels = {
  receiptTitle: 'Payment receipt',
  companyLabel: 'Business',
  vendorLabel: 'Vendor',
  dateLabel: 'Date',
  amountLabel: 'Amount',
  method: 'Method',
  reference: 'Reference',
  balanceAfter: 'Balance after',
  payment: 'Payment',
  advance: 'Advance',
  statusLabel: 'Status',
  recorded: 'Recorded',
  received: 'Received',
  waitingSync: 'Waiting',
  notReceived: 'Not received',
  vendorSays: 'Vendor says',
  receiptFooter: 'Payment recorded in Waves Business',
};
/** The page's words, without its markup. */
const words = (html: string) =>
  html
    .replace(/<style.*?<\/style>/gs, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ');
const f = {
  locale: 'en-IN',
  money: (m: bigint) => `Rs ${Number(m) / 100}`,
  date: (d: string) => d,
};

describe('the vendor receipt PDF', () => {
  it('shows the total, the payment and the advance', () => {
    const said = words(render(receipt));
    expect(said).toContain('Rs 13000 Business');
    expect(said).toContain('Payment Rs 12500.75');
    expect(said).toContain('Advance Rs 499.25');
    // Headed by the business, never by the app.
    expect(said).toContain('Acme Payment receipt');
  });

  it('has no parts when nothing went beyond what was owed', () => {
    const said = words(render({ ...receipt, advance: 0n, total: 1250075n, balanceAfter: 0n }));
    expect(said).toContain('Rs 12500.75 Business');
    expect(said).not.toContain('Advance');
  });
});
