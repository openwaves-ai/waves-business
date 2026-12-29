/** The words of an exported or printed business report, in the app's language. */
import {
  companyTagLabel,
  ledgerWords,
  reimbursedOn,
  type CompanyEntry,
  type CompanyTag,
} from '@waves/core';

import { fill, type STRINGS_BY_LANGUAGE } from '@/i18n';
import type { CompanyExportLabels } from '@/lib/company/export';
import { presetTagLabel } from '@/lib/company/tagWords';

type ExportStrings = (typeof STRINGS_BY_LANGUAGE)['en']['company']['docs']['export'];

/** A tag's name: the business's own word first, then the built-in category. */
export const exportTagLabel =
  (e: ExportStrings, tags: readonly CompanyTag[]) =>
  (key: string): string => {
    const stored = tags.find((tag) => tag.key === key);
    if (stored) return presetTagLabel(e.tagWords, stored);
    return companyTagLabel(
      key,
      [],
      (k: string): string | undefined =>
        (e as unknown as Record<string, string>)[
          `cat${k.charAt(0).toUpperCase()}${k.slice(1)}`.replace('Repair', 'Repairs')
        ],
    );
  };

export function companyExportLabels(
  e: ExportStrings,
  tagLabel: (key: string) => string,
  locale: string,
): CompanyExportLabels {
  return {
    statement: e.myStatement,
    summary: e.summary,
    generatedOn: e.g_generatedOn,
    balance: e.balance,
    companyOwesAll: e.companyOwesAll,
    employeesOweAll: (amount) => fill(e.employeesOweAll, { amount }),
    companyOwesYou: e.companyOwesYou,
    youOweCompany: e.youOweCompany,
    settled: e.settled,
    totals: ledgerWords(locale).totals,
    byCategory: e.byCategory,
    employees: e.employees,
    entries: e.entries,
    pending: e.pending,
    brought: e.brought,
    colDate: e.g_colDate,
    colType: e.colType,
    colMember: e.g_colMember,
    colEmployeeId: e.employeeId,
    colPaidBy: e.paidBy,
    companyPayer: e.companyPayer,
    colStatus: e.g_colStatus,
    colAmount: e.g_colAmount,
    colBalance: e.g_colBalance,
    colNote: e.formNote,
    colReview: e.colReview,
    colVendor: e.vendor,
    colGstin: e.gstin,
    colInvoice: e.invoiceNo,
    colGst: e.gstAmount,
    detail: (entry, all) =>
      [
        entry.calcMode === 'distance_rate' && entry.distanceKm && entry.rateMinor !== null
          ? `${entry.distanceKm} ${entry.distanceUnit}${entry.fromText || entry.toText ? ` (${entry.fromText ?? ''} - ${entry.toText ?? ''})` : ''}`
          : null,
        reimbursedOn(entry, all)
          ? fill(e.reimbursedOn, { date: reimbursedOn(entry, all) ?? '' })
          : null,
      ]
        .filter(Boolean)
        .join('; '),
    none: e.none,
    footer: e.g_footer,
    kind: (entry: CompanyEntry) => {
      switch (entry.kind) {
        case 'expense':
          return entry.category ? tagLabel(entry.category) : e.catOther;
        case 'allowance':
          return e.bata;
        case 'advance':
          return e.kAdvance;
        case 'advance_writeoff':
          return e.kWriteoff;
        case 'wages':
        case 'wage_payment':
          return e.kWages;
        case 'allocation':
          return e.kAllocation;
        case 'pool_return':
          return e.kPoolReturn;
        case 'pool_adjustment':
          return e.kPoolAdjustment;
        case 'pool_request':
          return e.askTitle;
        case 'reimbursement':
          return entry.direction === 'employee_to_company' ? e.kCashReturned : e.kReimbursement;
      }
    },
    category: tagLabel,
    status: (entry) =>
      entry.status === 'submitted'
        ? e.awaiting
        : entry.status === 'rejected'
          ? e.rejected
          : e.statusApproved,
    totalRows: (totals) => [
      [e.expenses, totals.expenses],
      [e.bata, totals.allowance],
      [e.advances, totals.advances],
      [e.wages, totals.wages],
      [e.paidOut, totals.paidOut],
      [e.returned, totals.returned],
      [e.gstTotal, totals.gst],
    ],
  };
}
