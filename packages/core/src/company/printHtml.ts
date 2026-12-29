/**
 * Every page a company prints or shares as a PDF: bills, estimates, payslips, vendor receipts,
 * statements, purchase orders and reports. One copy for the phone and the web.
 *
 * Direction comes from the locale. Three rules keep a right-to-left page readable:
 *  - amounts, phone numbers, tax numbers and document numbers are always laid out left to right;
 *  - text somebody typed (names, items, notes) is isolated and takes its own direction, so an
 *    English name on an Arabic bill does not reorder what stands beside it;
 *  - amounts align right in every language, so the decimal points line up.
 */
import {
  billDueMinor,
  computeDocTotals,
  docNumberLabel,
  docTaxLabel,
  formatQty,
  lineAmount,
} from './documents';
import type { MirrorCompanyDoc } from '../sync/mirror';
import { orderLabel, orderLineTotal, orderTotal, type VendorOrder } from './vendorOrders';
import {
  receiptLabel,
  receiptStatus,
  type VendorReceipt,
  type VendorStatementRow,
} from './vendorViews';

export const isRtlLocaleTag = (locale: string): boolean => /^(ar|fa|he|ur)\b/i.test(locale);

const esc = (text: string): string =>
  text.replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!,
  );
/** A number, phone, code or amount: always left to right. */
const ltr = (text: string): string => `<bdi dir="ltr">${esc(text)}</bdi>`;
/** Inside right-to-left text, "+91 90000 00001" and "600 x 600 mm" would print with their parts swapped. */
const typed = (text: string): string =>
  /[\u0590-\u08ff]/.test(text)
    ? text
        .split(/(\+?\d[A-Za-z0-9.,:×/@%-]*(?: [A-Za-z0-9.,:×/@%-]+)*)/)
        .map((part, i) => {
          if (i % 2 === 0) return esc(part);
          const run = part.replace(/[ .,:/-]+$/, '');
          return ltr(run) + esc(part.slice(run.length));
        })
        .join('')
    : esc(text);
/** Typed text: its own direction, isolated from its neighbours. */
const own = (text: string): string => `<bdi>${typed(text)}</bdi>`;
/** A form's label on paper: "Notes (optional)" prints as "Notes". */
const label = (text: string): string => esc(text.replace(/\s*\([^()]*\)$/, ''));

/** The same isolation for an amount placed inside a sentence, where there is no markup. */
export const ltrText = (text: string): string => `\u2066${text}\u2069`;
/** The text without isolation marks, for a spreadsheet cell. */
export const withoutIsolates = (text: string): string => text.replace(/[\u2066-\u2069]/g, '');

/**
 * No tabular-nums or other font feature here: Android's PDF writer gives the swapped digits no text value, so
 * a copied or imported 598.00 loses its 8. The digits of Roboto and Arial have one width as they are.
 */
const CSS = `@page{size:A4;margin:16mm}*{box-sizing:border-box}
body{font:13px/1.45 -apple-system,Roboto,Arial,"Noto Sans",sans-serif;color:#242238;margin:0;text-align:start;overflow-wrap:anywhere}
h1{font-size:22px;line-height:1.3;margin:0}h2{font-size:15px;margin:18px 0 6px;break-after:avoid}p{margin:4px 0}
header{display:flex;align-items:center;gap:16px;margin-bottom:12px}header img{width:64px;height:64px;object-fit:contain}
table{width:100%;border-collapse:collapse;margin:10px 0}thead{display:table-header-group}tr{break-inside:avoid}
th,td{padding:7px 6px;border-bottom:1px solid #ddd;text-align:start;vertical-align:top}th{color:#55536a;overflow-wrap:normal}
.num{direction:ltr;unicode-bidi:isolate;text-align:right;white-space:nowrap;width:1%}
th.num{direction:inherit;white-space:normal}.date{white-space:nowrap;width:1%}
.summary{width:60%;margin-inline-start:auto;break-inside:avoid}.strong td{font-weight:700}
.brand{color:#0a66c2;font-weight:800;font-size:18px}.big{font-size:22px;font-weight:800;color:#0a66c2;break-inside:avoid}
.k{color:#55536a;width:38%}.note{white-space:pre-wrap;unicode-bidi:plaintext}.pay{text-align:center;break-inside:avoid}
.pay img{width:140px;height:140px}footer,.muted{color:#6b6880;font-size:11px}footer{margin-top:24px}`;

function page(locale: string, title: string, body: string, css = ''): string {
  return `<!doctype html><html lang="${esc(locale)}" dir="${isRtlLocaleTag(locale) ? 'rtl' : 'ltr'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(title)}</title><style>${CSS}${css}</style></head><body>${body}</body></html>`;
}

/** Only a plain web address is ever loaded into a printed page. */
function logoImg(logoUrl: string | null | undefined): string {
  try {
    const url = new URL(logoUrl ?? '');
    if (
      ['https:', 'http:'].includes(url.protocol) &&
      url.hostname &&
      !url.username &&
      !url.password
    )
      return `<img alt="" src="${esc(url.href)}">`;
  } catch {
    /* No usable remote logo. */
  }
  return '';
}

/** What every printed page needs to write amounts and dates. */
export interface PrintFormat {
  money: (minor: bigint) => string;
  date: (iso: string) => string;
  /** The app's locale: sets the page's language and direction. */
  locale: string;
}

// ── Estimates and bills ─────────────────────────────────────────────────────

export interface CompanyDocPdfLabels {
  estimate: string;
  bill: string;
  date: string;
  billTo: string;
  estimateFor: string;
  description: string;
  qty: string;
  rate: string;
  amount: string;
  subtotal: string;
  discount: string;
  total: string;
  payments: string;
  amountLeft: string;
  notes: string;
  footer: string;
  taxNumber: string;
}
export interface CompanyDocPdfOptions {
  companyName: string;
  logoUrl?: string | null;
  /** The business's own tax number (GSTIN), printed under its name on a document that charges tax. */
  taxNumber?: string | null;
  labels: CompanyDocPdfLabels;
  formatMoney: (minor: bigint) => string;
  formatDate: (date: string) => string;
  locale: string;
  /** Pay-by-UPI block: shown on a bill with an amount due. `qrDataUrl` is a PNG data URI of the UPI link. */
  upi?: { id: string; qrDataUrl: string; scanLabel: string };
}

export function renderCompanyDocHtml(doc: MirrorCompanyDoc, options: CompanyDocPdfOptions): string {
  const { labels: l, formatMoney, formatDate, locale } = options;
  const isBill = doc.docType === 'bill';
  const due = billDueMinor(doc.totalMinor, doc.paidMinor);
  const cell = (v: bigint) => `<td class="num">${esc(formatMoney(v))}</td>`;
  const row = (name: string, value: bigint, strong = false) =>
    `<tr${strong ? ' class="strong"' : ''}><td><bdi>${label(name)}</bdi></td>${cell(value)}</tr>`;
  const { subtotalMinor } = computeDocTotals(doc.items, doc.discountMinor);
  const upi = options.upi;
  const showUpi =
    isBill && upi && due > 0n && /^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(upi.qrDataUrl);
  const typeName = isBill ? l.bill : l.estimate;
  const number = docNumberLabel(doc.docType, doc.number);
  return page(
    locale,
    `${typeName} ${number}`,
    `<header>${logoImg(options.logoUrl)}<div><h1>${own(options.companyName)}</h1>${doc.tax && options.taxNumber ? `<p>${esc(l.taxNumber)}: ${ltr(options.taxNumber)}</p>` : ''}</div></header>
<h2>${esc(typeName)} · ${ltr(number)}</h2><p>${esc(l.date)}: ${own(formatDate(doc.docDate))}</p>
<h2>${esc(isBill ? l.billTo : l.estimateFor)}</h2><p>${own(doc.customerName)}${doc.customerPhone ? `<br>${ltr(doc.customerPhone)}` : ''}</p>
<table><thead><tr><th>${esc(l.description)}</th><th class="num">${esc(l.qty)}</th><th class="num">${esc(l.rate)}</th><th class="num">${esc(l.amount)}</th></tr></thead><tbody>${doc.items
      .map(
        (i) =>
          `<tr><td>${own(i.description)}</td><td class="num">${esc(formatQty(i.qtyMilli))}</td>${cell(i.rateMinor)}${cell(lineAmount(i))}</tr>`,
      )
      .join('')}</tbody></table>
<table class="summary"><tbody>${row(l.subtotal, subtotalMinor)}${doc.discountMinor > 0n ? row(l.discount, -doc.discountMinor) : ''}${doc.tax ? row(docTaxLabel(doc.tax), doc.taxMinor ?? 0n) : ''}${row(l.total, doc.totalMinor, true)}${isBill ? row(l.payments, doc.paidMinor) + row(l.amountLeft, due, true) : ''}</tbody></table>
${isBill && doc.payments.length ? `<h2>${esc(l.payments)}</h2><table class="summary"><tbody>${doc.payments.map((p) => `<tr><td>${own(formatDate(p.paidOn))}</td>${cell(p.amountMinor)}</tr>`).join('')}</tbody></table>` : ''}
${showUpi ? `<div class="pay"><img alt="" src="${upi.qrDataUrl}"><p><b>${esc(upi.scanLabel)}</b><br>${ltr(upi.id)}</p></div>` : ''}
${doc.notes ? `<h2>${label(l.notes)}</h2><p class="note">${typed(doc.notes)}</p>` : ''}<footer>${esc(l.footer)}</footer>`,
  );
}

// ── Payslip ─────────────────────────────────────────────────────────────────

export interface PayslipLabels {
  title: string;
  employee: string;
  period: string;
  paidOn: string;
  days: string;
  wages: string;
  allowances: string;
  gross: string;
  advanceCut: string;
  deductions: string;
  net: string;
  paidNow: string;
  stillDue: string;
  footer: string;
}
export interface PayslipData {
  companyName: string;
  logoUrl?: string | null;
  employeeName: string;
  employeeId?: string | null;
  periodStart: string;
  periodEnd: string;
  paidOn: string;
  days?: string | null;
  wages: bigint;
  allowances: bigint;
  gross: bigint;
  advanceCut: bigint;
  deductions: bigint;
  net: bigint;
  /** Cash paid now, when it differs from net (a part payment, or earlier dues paid with it). */
  paidNow?: bigint;
  /** Wages still owed after a part payment. */
  stillDue?: bigint;
}

export function renderPayslipHtml(data: PayslipData, l: PayslipLabels, fmt: PrintFormat): string {
  const row = (name: string, amount: bigint, always = false, strong = false) =>
    amount !== 0n || always
      ? `<tr${strong ? ' class="strong"' : ''}><td>${esc(name)}</td><td class="num">${esc(fmt.money(amount))}</td></tr>`
      : '';
  const line = (name: string, html: string) => `${esc(name)}: ${html}`;
  return page(
    fmt.locale,
    l.title,
    `<header>${logoImg(data.logoUrl)}<h1>${own(data.companyName)}</h1></header><h2>${esc(l.title)}</h2>
<p>${line(l.employee, own(data.employeeName) + (data.employeeId ? ` · ${ltr(data.employeeId)}` : ''))}<br>${line(l.period, `${own(fmt.date(data.periodStart))} – ${own(fmt.date(data.periodEnd))}`)}<br>${line(l.paidOn, own(fmt.date(data.paidOn)))}</p>
<table class="summary"><tbody>${data.days ? `<tr><td>${esc(l.days)}</td><td class="num">${esc(data.days)}</td></tr>` : ''}${row(l.wages, data.wages)}${row(l.allowances, data.allowances)}${row(l.gross, data.gross, true)}${row(l.advanceCut, data.advanceCut)}${row(l.deductions, data.deductions)}${row(l.net, data.net, true, true)}${data.paidNow !== undefined && data.paidNow !== data.net ? row(l.paidNow, data.paidNow, true) : ''}${row(l.stillDue, data.stillDue ?? 0n)}</tbody></table>
<footer>${esc(l.footer)}</footer>`,
  );
}

// ── Vendors ─────────────────────────────────────────────────────────────────

export interface ReceiptLabels {
  receiptTitle: string;
  companyLabel: string;
  vendorLabel: string;
  dateLabel: string;
  method: string;
  reference: string;
  balanceAfter: string;
  payment: string;
  advance: string;
  statusLabel: string;
  recorded: string;
  received: string;
  waitingSync: string;
  notReceived: string;
  vendorSays: string;
  receiptFooter: string;
  methods: Record<string, string>;
}

export function renderReceiptHtml(
  r: VendorReceipt,
  company: string,
  l: ReceiptLabels,
  f: PrintFormat,
): string {
  const row = (k: string, html: string) =>
    `<tr><td class="k">${label(k)}</td><td>${html}</td></tr>`;
  const status = {
    pending: l.waitingSync,
    disputed: l.notReceived,
    received: l.received,
    recorded: l.recorded,
  }[receiptStatus(r)];
  return page(
    f.locale,
    `${l.receiptTitle} ${receiptLabel(r.receiptNo)}`,
    `<div class="brand">${own(company)}</div><h1>${esc(l.receiptTitle)} ${ltr(receiptLabel(r.receiptNo))}</h1>
<p class="big">${ltr(f.money(r.total))}</p><table><tbody>
${row(l.companyLabel, own(company))}${row(l.vendorLabel, own(r.vendorName))}${row(l.dateLabel, own(f.date(r.date)))}
${r.advance > 0n ? row(l.payment, ltr(f.money(r.amount))) + row(l.advance, ltr(f.money(r.advance))) : ''}
${r.method ? row(l.method, own(l.methods[r.method] ?? r.method)) : ''}${r.reference ? row(l.reference, own(r.reference)) : ''}
${row(l.balanceAfter, r.balanceAfter < 0n ? `${ltr(f.money(-r.balanceAfter))} ${esc(l.advance)}` : ltr(f.money(r.balanceAfter)))}
${row(l.statusLabel, esc(status))}
${r.disputed && r.disputeNote ? row(l.vendorSays, own(r.disputeNote)) : ''}</tbody></table>
<footer>${esc(l.receiptFooter)}</footer>`,
  );
}

export interface StatementLabels {
  statementTitle: string;
  dateLabel: string;
  amountLabel: string;
  balance: string;
  kinds: Record<string, string>;
}

export function renderStatementHtml(
  vendorName: string,
  company: string,
  rows: readonly VendorStatementRow[],
  balance: bigint,
  l: StatementLabels,
  f: PrintFormat,
): string {
  const cell = (v: bigint) => `<td class="num">${esc(f.money(v))}</td>`;
  const body = rows
    .map(
      (r) =>
        `<tr><td class="date">${own(f.date(r.date))}</td><td>${esc(l.kinds[r.kind] ?? r.kind)}${
          r.receiptNo ? ` ${ltr(receiptLabel(r.receiptNo))}` : ''
        }${r.note ? ` · ${own(r.note)}` : ''}</td>${cell(r.signed)}${cell(r.balance)}</tr>`,
    )
    .join('');
  return page(
    f.locale,
    `${l.statementTitle} ${vendorName}`,
    `<div class="brand">${own(company)}</div><h1>${esc(l.statementTitle)}</h1><p>${own(vendorName)}</p>
<table><thead><tr><th class="date">${esc(l.dateLabel)}</th><th></th><th class="num">${esc(l.amountLabel)}</th><th class="num">${esc(l.balance)}</th></tr></thead><tbody>${body}</tbody></table>
<p class="big">${esc(l.balance)}: ${ltr(f.money(balance))}</p>`,
  );
}

export interface OrderLabels {
  purchaseOrder: string;
  companyLabel: string;
  vendorLabel: string;
  itemName: string;
  itemQty: string;
  itemPrice: string;
  amountLabel: string;
  /** "Expected {date}" */
  expectedOn: string;
  total: string;
  units: Record<string, string>;
}

export function renderOrderHtml(
  o: VendorOrder,
  vendorName: string,
  company: string,
  l: OrderLabels,
  f: PrintFormat,
): string {
  const rows = o.items
    .map(
      (i) =>
        `<tr><td>${own(i.name)}</td><td>${ltr(i.qty.includes('.') ? i.qty.replace(/\.?0+$/, '') : i.qty)} ${own(
          l.units[i.unit] ?? i.unit,
        )}</td><td class="num">${esc(f.money(i.unitPrice))}</td><td class="num">${esc(
          f.money(orderLineTotal(i.qty, i.unitPrice)),
        )}</td></tr>`,
    )
    .join('');
  return page(
    f.locale,
    `${l.purchaseOrder} ${orderLabel(o.orderNo)}`,
    `<div class="brand">${own(company)}</div><h1>${esc(l.purchaseOrder)} ${ltr(orderLabel(o.orderNo))}</h1>
<p>${esc(l.companyLabel)}: ${own(company)}<br>${esc(l.vendorLabel)}: ${own(vendorName)}${
      o.expectedOn ? `<br>${esc(l.expectedOn.replace('{date}', f.date(o.expectedOn)))}` : ''
    }</p>
<table><thead><tr><th>${esc(l.itemName)}</th><th>${esc(l.itemQty)}</th><th class="num">${esc(l.itemPrice)}</th><th class="num">${esc(l.amountLabel)}</th></tr></thead><tbody>${rows}</tbody></table>
<p class="big">${esc(l.total)}: ${ltr(f.money(orderTotal(o.items)))}</p>${o.note ? `<p class="note">${typed(o.note)}</p>` : ''}`,
  );
}

// ── Statements and reports ──────────────────────────────────────────────────

/** A table cell: the text to print, and the number a spreadsheet should sum. */
export interface CompanyCell {
  readonly text: string;
  readonly value?: number;
  /** Money only: the exact major-unit string from the bigint (the number above can round). */
  readonly exact?: string;
}
export interface CompanyExportSection {
  readonly heading: string;
  readonly columns: readonly string[];
  readonly rows: readonly (readonly CompanyCell[])[];
}
export interface CompanyExportModel {
  readonly title: string;
  readonly subtitle: string;
  readonly generatedOn: string;
  readonly headline: readonly (readonly [string, string])[];
  readonly sections: readonly CompanyExportSection[];
  readonly locale: string;
  readonly footer: string;
}

export function renderCompanyExportHtml(model: CompanyExportModel, noneLabel: string): string {
  // Twelve columns do not fit an upright page in Tamil.
  const wide = model.sections.some((x) => x.columns.length > 10) ? '@page{size:A4 landscape}' : '';
  // A column is numeric when every row's cell there carries a number.
  const numeric = (s: CompanyExportSection, i: number) =>
    s.rows.every((r) => r[i]?.value !== undefined);
  // Dates, GST numbers and staff ids stay on one line.
  const isCode = (text: string) => /^(?=.*\d)[A-Z0-9-]{4,20}$/.test(text);
  const body = model.sections
    .map((s) => {
      // Headings over nothing line up with nothing.
      if (!s.rows.length) return `<h2>${esc(s.heading)}</h2><p class="muted">${esc(noneLabel)}</p>`;
      const head = s.columns
        .map((c, i) => `<th${numeric(s, i) ? ' class="num"' : ''}>${label(c)}</th>`)
        .join('');
      const rows = s.rows
        .map(
          (r) =>
            `<tr>${r
              .map((c) =>
                c.value !== undefined
                  ? `<td class="num">${esc(c.text)}</td>`
                  : `<td${isCode(c.text) ? ' class="date"' : ''}>${own(c.text)}</td>`,
              )
              .join('')}</tr>`,
        )
        .join('');
      return `<h2>${esc(s.heading)}</h2><table${s.columns.length > 8 ? ' class="wide"' : ''}><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table>`;
    })
    .join('');
  const headline = model.headline
    .map(([name, value]) => `<p>${esc(name)}<br><b>${esc(value)}</b></p>`)
    .join('');
  return page(
    model.locale,
    model.title,
    `<h1>${typed(model.title)}</h1><p class="muted">${esc(model.subtitle)} · ${ltr(model.generatedOn)}</p>${headline}${body}<footer>${esc(model.footer)}</footer>`,
    `${wide}table{font-size:11px}th,td{padding:5px 4px}.wide{font-size:8.5px}.wide th{font-size:8px}.wide th,.wide td{padding:4px 2px}`,
  );
}
