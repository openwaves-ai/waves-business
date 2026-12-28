import type { CompanyEntry } from '@waves/core';

import type { WebStrings } from '@/i18n';
import { exportTagLabel } from '@/lib/company/exportLabels';
import { parseCompanyTags } from '@/lib/company/settings';
import type { CompanyView } from '@/lib/company/view';

/** A stored category in words: the business's own tag name, else the built-in one in this language. */
export function categoryName(
  t: WebStrings['company'],
  view: Pick<CompanyView, 'group'>,
  category: string,
): string {
  return exportTagLabel(t.docs.export, parseCompanyTags(view.group?.company_tags))(category);
}

/** What an entry is, in words: a tag name for an expense, else its kind. */
export function kindLabel(
  t: WebStrings['company'],
  view: CompanyView,
  entry: CompanyEntry,
): string {
  switch (entry.kind) {
    case 'expense':
      return entry.category ? categoryName(t, view, entry.category) : t.kind.expense;
    case 'allowance':
      return t.kind.bata;
    case 'advance':
      return t.kind.advance;
    case 'advance_writeoff':
      return t.kind.writeoff;
    case 'wages':
    case 'wage_payment':
      return t.kind.wages;
    case 'allocation':
      return t.kind.allocation;
    case 'pool_return':
      return t.kind.poolReturn;
    case 'pool_adjustment':
      return t.kind.poolAdjustment;
    case 'pool_request':
      return t.kind.poolRequest;
    case 'reimbursement':
      return entry.direction === 'employee_to_company' ? t.kind.cashReturned : t.kind.reimbursement;
  }
}
