import { describe, expect, it } from 'vitest';
import {
  computeDocTotals,
  format,
  isRtlLocaleTag,
  ltrText,
  money,
  renderCompanyDocHtml,
  renderCompanyExportHtml,
  renderOrderHtml,
  renderPayslipHtml,
  renderReceiptHtml,
  renderStatementHtml,
  withoutIsolates,
  type MirrorCompanyDoc,
  type CurrencyCode,
} from '../src';

const labels = new Proxy({} as Record<string, unknown>, {
  get: (_t, key) =>
    key === 'notes' ? 'Notes (optional)' : key === 'methods' ? { upi: 'UPI' } : `L-${String(key)}`,
}) as never;
const inr = (locale: string) => (m: bigint) => format(money(m, 'INR' as CurrencyCode), { locale });

const items = Array.from({ length: 30 }, (_, n) => ({
  description: `${n + 1}. بلاط 600 x 600 mm`,
  qtyMilli: BigInt(1333 * (n + 1)),
  rateMinor: BigInt(12345 + n * 777),
  amountMinor: 0n,
}));
const bill = (discount: bigint, bp: number, lines = items): MirrorCompanyDoc => {
  const tax = { label: 'GST', bp };
  const t = computeDocTotals(lines, discount, tax);
  return {
    docType: 'bill',
    number: 42,
    customerName: 'بالاسوبرامانيام / Balu & Sons',
    customerPhone: '+91 90000 00001',
    docDate: '2026-12-07',
    items: lines,
    discountMinor: discount,
    tax,
    taxMinor: t.taxMinor,
    totalMinor: t.totalMinor,
    currency: 'INR',
    notes: 'اتصل على +91 90000 00001.',
    status: 'sent',
    payments: [],
    paidMinor: 0n,
  } as unknown as MirrorCompanyDoc;
};
const print = (doc: MirrorCompanyDoc, locale: string, money = inr(locale)) =>
  renderCompanyDocHtml(doc, {
    companyName: 'شركة <الأفق> LLC',
    taxNumber: '33ABCDE1234F1Z5',
    labels,
    formatMoney: money,
    formatDate: (d) => d,
    locale,
  });

const f = (locale: string) => ({ money: inr(locale), date: (d: string) => d, locale });
const receipt = {
  receiptNo: 7,
  amount: 50125n,
  advance: 9875n,
  total: 60000n,
  vendorName: 'V',
  date: '2026-12-07',
  method: 'upi',
  reference: '4412/0099',
  balanceAfter: 0n,
  disputed: false,
  disputeNote: null,
};
const payslip = {
  companyName: 'C',
  employeeName: 'E',
  employeeId: null,
  periodStart: '2026-12-01',
  periodEnd: '2026-12-31',
  paidOn: '2026-12-31',
  days: '26',
  wages: 160000n,
  allowances: 0n,
  gross: 160000n,
  advanceCut: 0n,
  deductions: 0n,
  net: 160000n,
  paidNow: 160000n,
  stillDue: 0n,
};
const cells = (...minor: bigint[]) =>
  minor.map((m) => [{ text: `Item ${m}` }, { text: inr('en-IN')(m), value: Number(m) / 100 }]);
const summary = renderCompanyExportHtml(
  {
    title: 'Business summary',
    subtitle: 'This month',
    generatedOn: '2026-12-29',
    headline: [],
    sections: [
      {
        heading: 'Totals',
        columns: ['Type', 'Amount'],
        rows: cells(59800n, 128330n, 1585050n, 160000n, 111111n),
      },
      { heading: 'Expenses by category', columns: ['Category', 'Amount'], rows: [] },
    ],
    locale: 'en-IN',
    footer: '',
  },
  'Nothing recorded',
);
const order = {
  orderNo: 6,
  items: [{ name: 'Cement', qty: '68', unit: 'bags', unitPrice: 6800n, position: 0 }],
};
const allPages = (): Record<string, string> => ({
  bill: print(bill(0n, 1800), 'en-IN'),
  payslip: renderPayslipHtml(payslip, labels, f('en-IN')),
  receipt: renderReceiptHtml(receipt as never, 'C', labels, f('en-IN')),
  statement: renderStatementHtml('V', 'C', [], 6800n, labels, f('en-IN')),
  order: renderOrderHtml(order as never, 'V', 'C', labels, f('en-IN')),
  summary,
});

describe('text of the PDF', () => {
  it('asks for no font feature, which costs digits in the text of an Android PDF', () => {
    for (const [name, html] of Object.entries(allPages()))
      expect(html, name).not.toMatch(/font-variant|font-feature|tabular-nums/);
  });

  it('prints no column headings over an empty section', () => {
    expect(summary).toContain('<h2>Expenses by category</h2><p class="muted">Nothing recorded</p>');
    expect(summary.match(/<thead>/g)).toHaveLength(1);
  });
});

describe('direction', () => {
  it.each([
    ['en-IN', 'ltr'],
    ['hi-IN', 'ltr'],
    ['ta-IN', 'ltr'],
    ['ar-IN', 'rtl'],
  ])('%s pages are %s, whatever the device is set to', (locale, dir) => {
    const pages = [
      print(bill(0n, 1800), locale),
      renderPayslipHtml(payslip, labels, f(locale)),
      renderStatementHtml('V', 'C', [], 0n, labels, f(locale)),
    ];
    for (const html of pages) {
      expect(html).toContain(`dir="${dir}"`);
      expect(html).not.toMatch(/text-align:left/);
    }
    expect(isRtlLocaleTag(locale)).toBe(dir === 'rtl');
  });

  it('keeps phone numbers and sizes left to right inside Arabic text', () => {
    const html = print(bill(0n, 1800), 'ar-IN');
    expect(html).toContain('<bdi dir="ltr">600 x 600 mm</bdi>');
    expect(html).toContain('اتصل على <bdi dir="ltr">+91 90000 00001</bdi>.');
    expect(html).toContain('شركة &lt;الأفق&gt; LLC');
  });

  it('repeats the column headings on each page and keeps rows whole', () => {
    const html = print(bill(0n, 1800), 'ar-IN');
    expect(html).toMatch(/<thead>[\s\S]*L-/);
    expect(html).toContain('thead{display:table-header-group}');
    expect(html).toContain('tr{break-inside:avoid}');
  });

  it('prints a form label without its "(optional)"', () => {
    expect(print(bill(0n, 1800), 'en-IN')).toContain('<h2>Notes</h2>');
  });

  it('wraps an amount for a sentence, and unwraps it for a spreadsheet', () => {
    expect(ltrText('5 ₹')).toBe('\u2066' + '5 ₹' + '\u2069');
    expect(withoutIsolates(ltrText('5 ₹'))).toBe('5 ₹');
  });

  it('isolates a receipt reference', () => {
    const html = renderReceiptHtml(receipt as never, 'C', labels, f('ar-IN'));
    expect(html).toMatch(/<bdi[^>]*>4412\/0099<\/bdi>/);
  });
});

describe('printed totals', () => {
  /** The number cells of the page, read back as minor units. */
  const printed = (html: string): bigint[] =>
    [...html.matchAll(/<td class="num">(-?\d+)<\/td>/g)].map((m) => BigInt(m[1]!));

  it('equal the app’s own totals for every GST rate, with rounding', () => {
    const lines = items.map((x) => ({ ...x, description: 'Item' }));
    let rounded = 0;
    for (const bp of [25, 300, 500, 1200, 1800, 2800, 4000])
      for (const discount of [0n, 1n, 333n, 12345n])
        for (const count of [1, 2, 7, 30]) {
          const doc = bill(discount, bp, lines.slice(0, count));
          const t = computeDocTotals(doc.items, discount, doc.tax);
          if (((t.subtotalMinor - discount) * BigInt(bp)) % 10000n !== 0n) rounded += 1;
          const html = print(doc, 'en-IN', String);
          const summary = printed(html.slice(html.indexOf('class="summary"')));
          expect(summary.slice(0, discount > 0n ? 4 : 3)).toEqual([
            t.subtotalMinor,
            ...(discount > 0n ? [-discount] : []),
            t.taxMinor,
            t.totalMinor,
          ]);
          // Line amounts add up to the subtotal, and the summary adds up to the total.
          const body = html.slice(html.indexOf('<tbody>'), html.indexOf('</tbody>'));
          const amounts = [...body.matchAll(/(-?\d+)<\/td><\/tr>/g)].map((m) => BigInt(m[1]!));
          expect(amounts).toHaveLength(count);
          expect(amounts.reduce((a, b) => a + b, 0n)).toBe(t.subtotalMinor);
          expect(t.subtotalMinor - discount + t.taxMinor).toBe(t.totalMinor);
        }
    expect(rounded).toBeGreaterThan(50);
  });
});
