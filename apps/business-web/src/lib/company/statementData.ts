import {
  formatCompanyStatement,
  minorUnitExponent,
  type CurrencyCode,
  type CompanyEntry,
  type CompanyStatement,
} from '@waves/core';

import { fillText } from './wagesStrings';
import type { CompanyStrings } from '@/i18n-company';

export type StatementPeriod = 'month' | 'last' | 'all';

const pad = (n: number): string => String(n).padStart(2, '0');

/** Inclusive yyyy-mm-dd bounds for a period (same rule as the phone). */
export function periodRange(period: StatementPeriod, today: string): { from: string; to: string } {
  const year = Number(today.slice(0, 4));
  const month = Number(today.slice(5, 7));
  if (period === 'all') return { from: '0000-01-01', to: '9999-12-31' };
  const target =
    period === 'month'
      ? { y: year, m: month }
      : month === 1
        ? { y: year - 1, m: 12 }
        : { y: year, m: month - 1 };
  const last = new Date(Date.UTC(target.y, target.m, 0)).getUTCDate();
  return {
    from: `${target.y}-${pad(target.m)}-01`,
    to: `${target.y}-${pad(target.m)}-${pad(last)}`,
  };
}

/** `category` puts a stored category key in words (`labels.categoryName`). */
export function kindLabel(
  s: CompanyStrings['wages'],
  entry: CompanyEntry,
  category: (key: string) => string,
): string {
  switch (entry.kind) {
    case 'expense':
      return entry.category ? category(entry.category) : s.kOther;
    case 'allowance':
      return s.kBata;
    case 'advance':
      return s.kAdvance;
    case 'advance_writeoff':
      return s.kWriteoff;
    case 'wages':
    case 'wage_payment':
      return s.kWages;
    case 'allocation':
      return s.kAllocation;
    case 'pool_return':
      return s.kPoolReturn;
    case 'pool_adjustment':
      return s.kPoolAdjustment;
    case 'pool_request':
      return s.kAsk;
    case 'reimbursement':
      return entry.direction === 'employee_to_company' ? s.kCashReturned : s.kReimbursement;
  }
}

const GIVEN = new Set<CompanyEntry['kind']>(['advance', 'wages', 'wage_payment', 'allocation']);

/**
 * Which way a line's money went, said in words beside the amount: the business gave it, or the person
 * claims it. Null when the kind says it already (cash returned) or nobody is owed (the business paid).
 */
export function moneySide(
  entry: Pick<CompanyEntry, 'kind' | 'direction' | 'paidByCompany'>,
): 'given' | 'claimed' | null {
  if (GIVEN.has(entry.kind)) return 'given';
  if (entry.kind === 'reimbursement')
    return entry.direction === 'employee_to_company' ? null : 'given';
  return (entry.kind === 'expense' || entry.kind === 'allowance') && !entry.paidByCompany
    ? 'claimed'
    : null;
}

export function statementText(
  statement: CompanyStatement,
  company: string,
  employee: string,
  fmt: (minor: bigint) => string,
): string {
  return formatCompanyStatement(statement, { company, employee, money: fmt });
}

const csvCell = (v: string): string => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

/** Date, type, note, amount, running balance: plain numbers so a spreadsheet can add them. */
export function statementCsv(
  statement: CompanyStatement,
  currency: string,
  s: CompanyStrings['wages'],
  category: (key: string) => string,
): string {
  const minorUnit = (m: bigint): string => {
    const exp = minorUnitExponent(currency as CurrencyCode);
    const neg = m < 0n;
    const digits = (neg ? -m : m).toString().padStart(exp + 1, '0');
    const out = exp ? `${digits.slice(0, -exp)}.${digits.slice(-exp)}` : digits;
    return neg ? `-${out}` : out;
  };
  const rows = statement.rows.map(({ entry, delta, running }) =>
    [
      entry.occurredOn,
      kindLabel(s, entry, category),
      entry.note ?? '',
      minorUnit(delta),
      minorUnit(running),
    ]
      .map(csvCell)
      .join(','),
  );
  return ['Date,Type,Note,Amount,Balance', ...rows].join('\n');
}

export function saveText(name: string, mime: string, text: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: mime }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

export { fillText };
