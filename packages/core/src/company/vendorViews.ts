/**
 * What the Vendors screens show, worked out from vendors + ledger lines (bigint minor units).
 * Pure: the dashboard aggregates, the receipt and the statement.
 */
import { prevMonth } from './phase4';
import {
  openVendorBillRemainders,
  sortVendorLines,
  vendorBalance,
  vendorLineCounts,
  vendorMoneyOut,
  type Vendor,
  type VendorLine,
  type VendorPayMethod,
} from './vendors';

export type VendorStatus = 'settled' | 'overdue' | 'toReview' | 'toPay';
export type VendorFilter = 'all' | 'toPay' | 'settled' | 'toReview' | 'overdue' | 'receipts';
export type VendorPeriod = 'month' | 'lastMonth' | 'year' | 'all';

/** Is `date` (YYYY-MM-DD) inside the period, as of `today`? */
export function inVendorPeriod(date: string, period: VendorPeriod, today: string): boolean {
  if (period === 'all') return true;
  if (period === 'year') return date.startsWith(today.slice(0, 4));
  if (period === 'month') return date.startsWith(today.slice(0, 7));
  const y = Number(today.slice(0, 4));
  const m = Number(today.slice(5, 7));
  const last = m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`;
  return date.startsWith(last);
}

/** Payments recorded (counting lines) inside the period: the "Receipts" number. */
export function vendorReceiptCount(
  lines: readonly VendorLine[],
  period: VendorPeriod,
  today: string,
): number {
  return lines.filter(
    (l) =>
      vendorLineCounts(l) && l.kind === 'payment' && inVendorPeriod(l.occurredOn, period, today),
  ).length;
}

export interface VendorRow {
  readonly vendor: Vendor;
  readonly balance: bigint;
  /** Part of the balance on approved bills past their due date (never more than the balance). */
  readonly overdue: bigint;
  readonly toReview: number;
  /** Receipts (payments) in the dashboard's period. */
  readonly receipts: number;
  readonly status: VendorStatus;
  /** Newest live line, for the row's subtitle. */
  readonly latest: VendorLine | null;
}

export interface VendorDashboard {
  readonly totalToPay: bigint;
  readonly overdueVendors: number;
  readonly paidThisMonth: bigint;
  /** Vendor bills waiting for the company to confirm. */
  readonly billsToReview: number;
  /** Receipts in the period, across vendors. */
  readonly receipts: number;
  readonly rows: readonly VendorRow[];
  readonly counts: Record<VendorFilter, number>;
}

/**
 * The part of a vendor's balance that is overdue on `today` (YYYY-MM-DD). Payments settle the oldest bills
 * (by bill date) first, as on the server, so this matches the bills the overdue reminders and Remind name.
 */
export function vendorOverdue(lines: readonly VendorLine[], today: string): bigint {
  let late = 0n;
  for (const { bill, remaining } of openVendorBillRemainders(lines))
    if (bill.dueOn && bill.dueOn < today) late += remaining;
  return late;
}

export function vendorStatus(balance: bigint, overdue: bigint, toReview: number): VendorStatus {
  if (toReview > 0) return 'toReview';
  if (overdue > 0n) return 'overdue';
  return balance > 0n ? 'toPay' : 'settled';
}

/** Money handed to vendors this month and last, advances included, so "paid" totals can count it beside staff. */
export function paidToVendors(
  lines: readonly VendorLine[],
  today: string,
): { thisMonth: bigint; lastMonth: bigint } {
  const month = today.slice(0, 7);
  const before = prevMonth(month);
  let thisMonth = 0n;
  let lastMonth = 0n;
  for (const l of lines) {
    if (!vendorMoneyOut(l)) continue;
    if (l.occurredOn.startsWith(month)) thisMonth += l.amount;
    else if (l.occurredOn.startsWith(before)) lastMonth += l.amount;
  }
  return { thisMonth, lastMonth };
}

export function vendorDashboard(
  vendors: readonly Vendor[],
  lines: readonly VendorLine[],
  today: string,
  period: VendorPeriod = 'month',
): VendorDashboard {
  const month = today.slice(0, 7);
  const byVendor = new Map<string, VendorLine[]>();
  for (const l of lines)
    if (!l.deleted)
      (byVendor.get(l.vendorId) ?? byVendor.set(l.vendorId, []).get(l.vendorId)!).push(l);
  let totalToPay = 0n;
  let overdueVendors = 0;
  let billsToReview = 0;
  let receipts = 0;
  let paidThisMonth = 0n;
  const rows: VendorRow[] = [];
  for (const vendor of vendors) {
    const own = byVendor.get(vendor.id) ?? [];
    const balance = vendorBalance(own);
    const overdue = vendorOverdue(own, today);
    const toReview = own.filter((l) => l.kind === 'bill' && l.status === 'pending').length;
    if (balance > 0n) totalToPay += balance;
    if (overdue > 0n) overdueVendors += 1;
    billsToReview += toReview;
    const ownReceipts = vendorReceiptCount(own, period, today);
    receipts += ownReceipts;
    for (const l of own)
      if (vendorMoneyOut(l) && l.occurredOn.startsWith(month)) paidThisMonth += l.amount;
    rows.push({
      vendor,
      balance,
      overdue,
      toReview,
      receipts: ownReceipts,
      status: vendorStatus(balance, overdue, toReview),
      latest: sortVendorLines(own)[0] ?? null,
    });
  }
  const counts = {
    all: rows.length,
    toPay: filterVendorRows(rows, 'toPay').length,
    settled: filterVendorRows(rows, 'settled').length,
    toReview: filterVendorRows(rows, 'toReview').length,
    overdue: filterVendorRows(rows, 'overdue').length,
    receipts: filterVendorRows(rows, 'receipts').length,
  };
  return { totalToPay, overdueVendors, paidThisMonth, billsToReview, receipts, rows, counts };
}

/** Filter chip + search box (name or phone, case-insensitive). */
export function filterVendorRows(
  rows: readonly VendorRow[],
  filter: VendorFilter,
  query = '',
): VendorRow[] {
  const q = query.trim().toLowerCase();
  return rows.filter((r) => {
    if (filter === 'toPay' && r.balance <= 0n) return false;
    if (filter === 'settled' && r.balance > 0n) return false;
    if (filter === 'toReview' && r.toReview === 0) return false;
    if (filter === 'overdue' && r.overdue === 0n) return false;
    if (filter === 'receipts' && r.receipts === 0) return false;
    return !q || r.vendor.name.toLowerCase().includes(q) || (r.vendor.phone ?? '').includes(q);
  });
}

/** Latest live payment (by date, then creation) for "Last payment", with all that was handed over, as on its receipt. */
export function lastVendorPayment(
  lines: readonly VendorLine[],
): { readonly line: VendorLine; readonly total: bigint } | null {
  const [line] = sortVendorLines(lines.filter((l) => !l.deleted && l.kind === 'payment'));
  return line ? { line, total: line.amount + (advanceWith(line, lines)?.amount ?? 0n) } : null;
}

/** Remaining balance after paying `amount` now, and any part that becomes an advance. */
export function paymentOutcome(
  balance: bigint,
  amount: bigint,
): { remaining: bigint; advance: bigint } {
  const remaining = balance - amount;
  return { remaining, advance: remaining < 0n ? -remaining : 0n };
}

/**
 * What to record for an amount the company is paying: the part up to what is owed is a payment, anything beyond
 * it is an advance (the server refuses a payment above the balance). An advance the user chose stays one.
 */
export function splitVendorPayment(
  balance: bigint,
  amount: bigint,
  kind: 'payment' | 'advance',
): { payment: bigint; advance: bigint } {
  if (kind === 'advance') return { payment: 0n, advance: amount };
  const owed = balance > 0n ? balance : 0n;
  const payment = amount < owed ? amount : owed;
  return { payment, advance: amount - payment };
}

// ---- receipt ----

/**
 * The id of the advance saved together with a payment, when more was handed over than was owed: the payment's
 * id with its last bit flipped. The two rows have no other link (the server knows them as separate lines), and
 * the receipt must show both. Null for an id that is not a UUID.
 */
export function pairedAdvanceId(paymentId: string): string | null {
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(paymentId)) return null;
  return paymentId.slice(0, -1) + (parseInt(paymentId.slice(-1), 16) ^ 1).toString(16);
}

/** The advance handed over together with this payment, if there was one. */
function advanceWith(payment: VendorLine, lines: readonly VendorLine[]): VendorLine | undefined {
  const id = pairedAdvanceId(payment.id);
  return lines.find(
    (l) =>
      l.id === id && l.kind === 'advance' && l.vendorId === payment.vendorId && vendorLineCounts(l),
  );
}

export const receiptLabel = (no: number | null | undefined): string => (no ? `#R-${no}` : '');

export interface VendorReceipt {
  readonly receiptNo: number | null;
  readonly vendorName: string;
  readonly date: string;
  /** The part that paid what was owed. */
  readonly amount: bigint;
  /** What was handed over beyond that, kept as an advance (0 when nothing was). */
  readonly advance: bigint;
  /** Everything handed over: `amount` plus `advance`. */
  readonly total: bigint;
  readonly method: VendorPayMethod | null;
  readonly reference: string | null;
  readonly note: string | null;
  /** Balance owed after this payment (negative: the vendor holds an advance). */
  readonly balanceAfter: bigint;
  readonly received: boolean;
  /** The vendor said it never arrived, and what they wrote. */
  readonly disputed: boolean;
  readonly disputeNote: string | null;
  /** Not saved on the server yet. */
  readonly pending: boolean;
}

/**
 * Did `line` count before `payment` was recorded? Dates do not say: a payment can be dated before an entry that
 * was already there. The server stamps each entry as it saves it, in the order this phone queued them, and what
 * is still queued comes after what is saved: a phone clock is never compared with the server's. At equal times a
 * bill or an advance counts, and payments go by receipt number.
 */
function countedBefore(line: VendorLine, payment: VendorLine): boolean {
  if (line.queuedSeq !== undefined || payment.queuedSeq !== undefined)
    return (line.queuedSeq ?? -1) < (payment.queuedSeq ?? -1);
  // Compared as plain text: localeCompare puts "23+00:00" after "23.1+00:00".
  const at = line.reviewedAt ?? line.createdAt;
  if (at !== payment.createdAt) return at < payment.createdAt;
  return line.kind !== 'payment' || (line.receiptNo ?? 0) < (payment.receiptNo ?? 0);
}

/**
 * A payment's receipt. The balance is what was owed when the payment was recorded, less the payment and the
 * advance handed over with it, so it agrees with how the amount was split, and an entry added later with an
 * earlier date does not change a receipt already handed over.
 */
export function buildReceipt(
  line: VendorLine,
  vendor: Pick<Vendor, 'name'>,
  lines: readonly VendorLine[],
): VendorReceipt {
  const extra = advanceWith(line, lines);
  const upTo = lines.filter(
    (l) => l.id === line.id || l.id === extra?.id || countedBefore(l, line),
  );
  return {
    receiptNo: line.receiptNo ?? null,
    vendorName: vendor.name,
    date: line.occurredOn,
    amount: line.amount,
    advance: extra?.amount ?? 0n,
    total: line.amount + (extra?.amount ?? 0n),
    method: line.method ?? null,
    reference: line.reference ?? null,
    note: line.note,
    balanceAfter: vendorBalance(upTo),
    received: !!line.receivedAt,
    disputed: !!line.disputedAt,
    disputeNote: line.disputedAt ? (line.disputeNote ?? null) : null,
    pending: !!line.pending || !!extra?.pending,
  };
}

/**
 * What a receipt may claim: never "recorded" while the payment has not reached the server, and never
 * "waiting for the vendor" once the vendor said it did not arrive.
 */
export const receiptStatus = (
  r: Pick<VendorReceipt, 'pending' | 'received'> & { readonly disputed?: boolean },
): 'pending' | 'disputed' | 'received' | 'recorded' =>
  r.pending ? 'pending' : r.disputed ? 'disputed' : r.received ? 'received' : 'recorded';

// ---- statement ----

export interface VendorStatementRow {
  readonly date: string;
  readonly kind: VendorLine['kind'];
  readonly note: string | null;
  readonly receiptNo: number | null;
  /** Positive for a bill, negative for money paid. */
  readonly signed: bigint;
  readonly balance: bigint;
}

/**
 * Oldest first by date, counting lines only, with the running balance after each. This is the account by date:
 * for a backdated entry it differs from the receipt, which is the balance when the payment was recorded.
 */
export function buildVendorStatement(lines: readonly VendorLine[]): {
  rows: VendorStatementRow[];
  balance: bigint;
} {
  const rows: VendorStatementRow[] = [];
  let running = 0n;
  for (const l of [...sortVendorLines(lines)].reverse()) {
    if (!vendorLineCounts(l)) continue;
    const signed = l.kind === 'bill' ? l.amount : -l.amount;
    running += signed;
    rows.push({
      date: l.occurredOn,
      kind: l.kind,
      note: l.note,
      receiptNo: l.receiptNo ?? null,
      signed,
      balance: running,
    });
  }
  return { rows, balance: running };
}
