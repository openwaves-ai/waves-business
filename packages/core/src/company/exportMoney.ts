/**
 * What the business export adds to the staff entries: vendor accounts, and client bills and payments. Shared by
 * the phone and the web so both files hold the same rows. The words live here too, in the four languages.
 */
import type { CompanyEntry } from './index';
import type { CompanyCell, CompanyExportSection } from './printHtml';
import { paidToStaff } from './phase4';
import { vendorLineCounts, type Vendor, type VendorLine } from './vendors';
import { docNumberLabel, type DocPayment } from './documents';

/** Whose money an entry moved: the business's, the person's own, or nobody's (a request or a correction). */
export function entryPayer(
  entry: Pick<CompanyEntry, 'kind' | 'direction' | 'paidByCompany'>,
): 'business' | 'member' | null {
  if (entry.paidByCompany) return 'business';
  switch (entry.kind) {
    case 'expense':
    case 'allowance':
    case 'pool_return':
      return 'member';
    case 'reimbursement':
      return entry.direction === 'employee_to_company' ? 'member' : 'business';
    case 'advance':
    case 'wages':
    case 'wage_payment':
    case 'allocation':
      return 'business';
    case 'advance_writeoff':
    case 'pool_adjustment':
    case 'pool_request':
      return null;
  }
}

export interface LedgerWords {
  /** The first sheet and section: amounts added up by type. */
  readonly totals: string;
  /** The last line there: the money handed over, the same figure as "Paid" on the screens. */
  readonly paidOut: string;
  readonly vendors: string;
  readonly clients: string;
  readonly client: string;
  readonly vendorBill: string;
  readonly vendorPayment: string;
  readonly vendorAdvance: string;
  readonly clientBill: string;
  readonly clientPayment: string;
  /** Under the export screen's title: what the chosen report holds. */
  readonly aboutSummary: string;
  readonly aboutPayments: string;
  readonly aboutOwn: string;
}

const WORDS: Record<'en' | 'hi' | 'ta' | 'ar', LedgerWords> = {
  en: {
    totals: 'Totals by type',
    paidOut: 'Total paid to staff and vendors, advances included',
    vendors: 'Vendor accounts',
    clients: 'Client bills and payments',
    client: 'Client',
    vendorBill: 'Vendor bill',
    vendorPayment: 'Vendor payment',
    vendorAdvance: 'Vendor advance',
    clientBill: 'Client bill',
    clientPayment: 'Client payment',
    aboutSummary:
      'Staff entries and wages, vendor bills and payments, and client bills and payments that you can see. Estimates, orders and files are not in it.',
    aboutPayments:
      'Advances, wages and repayments to staff, vendor payments and advances, and client payments that you can see.',
    aboutOwn: 'Your own entries in this business.',
  },
  hi: {
    totals: 'प्रकार के अनुसार कुल',
    paidOut: 'कर्मचारियों और विक्रेताओं को कुल भुगतान, अग्रिम सहित',
    vendors: 'विक्रेता खाते',
    clients: 'क्लाइंट के बिल और भुगतान',
    client: 'क्लाइंट',
    vendorBill: 'विक्रेता का बिल',
    vendorPayment: 'विक्रेता को भुगतान',
    vendorAdvance: 'विक्रेता को अग्रिम',
    clientBill: 'क्लाइंट का बिल',
    clientPayment: 'क्लाइंट से भुगतान',
    aboutSummary:
      'कर्मचारियों की एंट्री और वेतन, विक्रेताओं के बिल और भुगतान, और क्लाइंट के बिल और भुगतान, जो आप देख सकते हैं। एस्टिमेट, ऑर्डर और फ़ाइलें इसमें नहीं हैं।',
    aboutPayments:
      'कर्मचारियों को अग्रिम, वेतन और वापसी, विक्रेताओं को भुगतान और अग्रिम, और क्लाइंट से मिले भुगतान, जो आप देख सकते हैं।',
    aboutOwn: 'इस बिज़नेस में आपकी अपनी एंट्री।',
  },
  ta: {
    totals: 'வகை வாரியான மொத்தம்',
    paidOut: 'ஊழியர்கள், விற்பனையாளர்களுக்குச் செலுத்திய மொத்தம், முன்பணம் உட்பட',
    vendors: 'விற்பனையாளர் கணக்குகள்',
    clients: 'வாடிக்கையாளர் பில், கட்டணம்',
    client: 'வாடிக்கையாளர்',
    vendorBill: 'விற்பனையாளர் பில்',
    vendorPayment: 'விற்பனையாளருக்கான கட்டணம்',
    vendorAdvance: 'விற்பனையாளருக்கான முன்பணம்',
    clientBill: 'வாடிக்கையாளர் பில்',
    clientPayment: 'வாடிக்கையாளர் கட்டணம்',
    aboutSummary:
      'நீங்கள் பார்க்கக்கூடிய ஊழியர் பதிவுகள், சம்பளம், விற்பனையாளர் பில்கள், கட்டணங்கள், வாடிக்கையாளர் பில்கள், கட்டணங்கள். மதிப்பீடுகள், ஆர்டர்கள், கோப்புகள் இதில் இல்லை.',
    aboutPayments:
      'நீங்கள் பார்க்கக்கூடிய ஊழியர் முன்பணம், சம்பளம், திருப்பிச் செலுத்தியவை, விற்பனையாளர் கட்டணங்கள், முன்பணம், வாடிக்கையாளர் கட்டணங்கள்.',
    aboutOwn: 'இந்த வணிகத்தில் உங்கள் சொந்தப் பதிவுகள்.',
  },
  ar: {
    totals: 'الإجمالي حسب النوع',
    paidOut: 'إجمالي المدفوع للموظفين والمورّدين، شاملًا السلف',
    vendors: 'حسابات المورّدين',
    clients: 'فواتير العملاء ودفعاتهم',
    client: 'العميل',
    vendorBill: 'فاتورة مورّد',
    vendorPayment: 'دفعة لمورّد',
    vendorAdvance: 'سلفة لمورّد',
    clientBill: 'فاتورة عميل',
    clientPayment: 'دفعة من عميل',
    aboutSummary:
      'قيود الموظفين والأجور، وفواتير المورّدين ودفعاتهم، وفواتير العملاء ودفعاتهم التي يمكنك رؤيتها. ولا يشمل التقديرات والطلبات والملفات.',
    aboutPayments:
      'السلف والأجور والمبالغ المردودة للموظفين، ودفعات المورّدين وسلفهم، ودفعات العملاء التي يمكنك رؤيتها.',
    aboutOwn: 'قيودك أنت في هذه المنشأة.',
  },
};

/** Takes a language (`ta`) or a locale (`ta-IN`). */
export function ledgerWords(language: string): LedgerWords {
  return WORDS[language.slice(0, 2).toLowerCase() as keyof typeof WORDS] ?? WORDS.en;
}

type LedgerKind = 'vendorBill' | 'vendorPayment' | 'vendorAdvance' | 'clientBill' | 'clientPayment';

export interface ExportMoneyRow {
  readonly side: 'vendor' | 'client';
  readonly kind: LedgerKind;
  readonly date: string;
  readonly name: string;
  readonly amount: bigint;
  /** Vendor lines only; a client bill or payment needs nobody's approval. */
  readonly status: VendorLine['status'] | null;
  /** The vendor's invoice number, or the number of our bill. */
  readonly number: string;
  /** Approved, so part of the totals. */
  readonly counts: boolean;
}

export interface LedgerDoc {
  readonly docType: 'estimate' | 'bill';
  readonly number: number | null;
  readonly customerName: string;
  readonly docDate: string;
  readonly totalMinor: bigint;
  readonly payments: readonly DocPayment[];
  readonly deleted: boolean;
}

const VENDOR_KIND = {
  bill: 'vendorBill',
  payment: 'vendorPayment',
  advance: 'vendorAdvance',
} as const;

/** Vendor lines and client bills with their payments, in the period, oldest first. Give it only what the viewer may see. */
export function ledgerRows(input: {
  readonly vendors: readonly Pick<Vendor, 'id' | 'name'>[];
  readonly lines: readonly VendorLine[];
  readonly docs: readonly LedgerDoc[];
  readonly from: string;
  readonly to: string;
}): ExportMoneyRow[] {
  const names = new Map(input.vendors.map((v) => [v.id, v.name]));
  const rows: ExportMoneyRow[] = [];
  for (const l of input.lines)
    if (!l.deleted)
      rows.push({
        side: 'vendor',
        kind: VENDOR_KIND[l.kind],
        date: l.occurredOn,
        name: names.get(l.vendorId) ?? '',
        amount: l.amount,
        status: l.status,
        number: l.invoiceNo ?? '',
        counts: vendorLineCounts(l),
      });
  for (const d of input.docs) {
    if (d.deleted || d.docType !== 'bill') continue;
    const base = {
      side: 'client' as const,
      name: d.customerName,
      status: null,
      number: d.number === null ? '' : docNumberLabel('bill', d.number),
      counts: true,
    };
    rows.push({ ...base, kind: 'clientBill', date: d.docDate, amount: d.totalMinor });
    for (const p of d.payments)
      rows.push({ ...base, kind: 'clientPayment', date: p.paidOn, amount: p.amountMinor });
  }
  return rows
    .filter((r) => r.date >= input.from && r.date <= input.to)
    .sort((a, b) => a.date.localeCompare(b.date));
}

/** The rows that moved money: no bills. */
export const ledgerPayments = (rows: readonly ExportMoneyRow[]): ExportMoneyRow[] =>
  rows.filter((r) => r.kind !== 'vendorBill' && r.kind !== 'clientBill');

/** Lines for the totals section, only the types that have something. */
export function ledgerTotals(
  rows: readonly ExportMoneyRow[],
  words: LedgerWords,
): readonly (readonly [string, bigint])[] {
  const kinds: LedgerKind[] = [
    'vendorBill',
    'vendorPayment',
    'vendorAdvance',
    'clientBill',
    'clientPayment',
  ];
  return kinds
    .map(
      (kind) =>
        [
          words[kind],
          rows.reduce((sum, r) => (r.kind === kind && r.counts ? sum + r.amount : sum), 0n),
        ] as const,
    )
    .filter(([, sum]) => sum !== 0n);
}

/**
 * Money handed to staff and vendors in the period, advances included: "Paid" on the screens, for any dates. The
 * types above it do not add up to it, because wages there are what was earned, before an advance was taken back.
 */
export function paidOutTotal(
  entries: readonly CompanyEntry[],
  ledger: readonly ExportMoneyRow[],
  period: { readonly from: string; readonly to: string },
): bigint {
  let paid = 0n;
  for (const e of entries)
    if (e.occurredOn >= period.from && e.occurredOn <= period.to) paid += paidToStaff(e);
  for (const r of ledger)
    if (r.counts && (r.kind === 'vendorPayment' || r.kind === 'vendorAdvance')) paid += r.amount;
  return paid;
}

export function ledgerSections(
  rows: readonly ExportMoneyRow[],
  words: LedgerWords,
  columns: {
    readonly date: string;
    readonly vendor: string;
    readonly type: string;
    readonly status: string;
    readonly number: string;
    readonly amount: string;
    readonly statusOf: (status: VendorLine['status']) => string;
  },
  money: (minor: bigint) => CompanyCell,
): CompanyExportSection[] {
  const text = (value: string): CompanyCell => ({ text: value });
  const section = (side: ExportMoneyRow['side']): CompanyExportSection => ({
    heading: side === 'vendor' ? words.vendors : words.clients,
    columns: [
      columns.date,
      side === 'vendor' ? columns.vendor : words.client,
      columns.type,
      columns.number,
      ...(side === 'vendor' ? [columns.status] : []),
      columns.amount,
    ],
    rows: rows
      .filter((r) => r.side === side)
      .map((r) => [
        text(r.date),
        text(r.name),
        text(words[r.kind]),
        text(r.number),
        ...(r.status ? [text(columns.statusOf(r.status))] : []),
        money(r.amount),
      ]),
  });
  return [section('vendor'), section('client')].filter((s) => s.rows.length > 0);
}

/** Names Excel accepts: no reserved characters, at most 31 characters, and no two the same. */
export function sheetNames(headings: readonly string[]): string[] {
  const used = new Set<string>();
  return headings.map((heading) => {
    const clean =
      heading
        .replace(/[\\/?*[\]:]/g, ' ')
        .replace(/^'+|'+$/g, '')
        .trim() || 'Sheet';
    let name = clean.slice(0, 31).trim();
    for (let n = 2; used.has(name.toLowerCase()); n += 1)
      name = `${clean.slice(0, 30 - String(n).length).trim()} ${n}`;
    used.add(name.toLowerCase());
    return name;
  });
}
