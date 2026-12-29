import { dashboardStats, type CompanyEntry } from '@waves/core';

/**
 * Payments hero: "paid" is this month's payments out, "pending" the same figure the Overview's
 * "Payments due" tile shows (owed to people plus, for owners, owed to vendors).
 */
export function paymentsHero(
  entries: readonly CompanyEntry[],
  memberIds: readonly string[],
  today: string,
  owedToVendors: bigint,
): { paid: bigint; pending: bigint } {
  const s = dashboardStats(entries, memberIds, today);
  return { paid: s.paidThisMonth, pending: s.owes + owedToVendors };
}

/** The round quick actions on Payments, in order; Record bill only for people who may use documents. */
export function paymentQuickActions(o: {
  canDocs: boolean;
}): ('payWages' | 'addExpense' | 'recordBill' | 'giveMoney')[] {
  return ['payWages', 'addExpense', ...(o.canDocs ? (['recordBill'] as const) : []), 'giveMoney'];
}
