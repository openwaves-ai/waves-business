/** What credits buy. `ask` (an advanced Ask Waves answer) is charged by the server itself. */
export type CreditKind = 'voice' | 'scan' | 'export' | 'group' | 'ask';
/** The kinds every server reports a cost for; `ask` is missing on a server older than Ask v2. */
type CoreCreditKind = Exclude<CreditKind, 'ask'>;
export type CreditsStatus = {
  credits: number;
  walletCap: number;
  perAd: number;
  costs: Record<CoreCreditKind, number> & { ask?: number };
  canWatch: boolean;
  reason:
    | null
    | 'ineligible'
    | 'wallet_full'
    | 'daily_cap'
    | 'hourly_cap'
    | 'gap'
    | 'voluntary_daily'
    | 'voluntary_weekly';
  nextAt: string | null;
};
export function parseCredits(raw: unknown): CreditsStatus | null {
  if (!raw || typeof raw !== 'object') return null;
  const s = raw as CreditsStatus;
  if (
    ![s.credits, s.walletCap, s.perAd].every((n) => Number.isInteger(n) && n >= 0) ||
    !s.costs ||
    !['voice', 'scan', 'export', 'group'].every(
      (k) => Number.isInteger(s.costs[k as CoreCreditKind]) && s.costs[k as CoreCreditKind] > 0,
    ) ||
    !(s.costs.ask === undefined || (Number.isInteger(s.costs.ask) && s.costs.ask > 0)) ||
    typeof s.canWatch !== 'boolean' ||
    ![
      null,
      'ineligible',
      'wallet_full',
      'daily_cap',
      'hourly_cap',
      'gap',
      'voluntary_daily',
      'voluntary_weekly',
    ].includes(s.reason) ||
    !(s.nextAt === null || (typeof s.nextAt === 'string' && Number.isFinite(Date.parse(s.nextAt))))
  )
    return null;
  return s;
}
/** What one advanced Ask answer costs: the server's price, 1 on a server that does not say. */
export const askCost = (s: CreditsStatus | null | undefined): number => s?.costs.ask ?? 1;
export const showCreditsRow = (paid: boolean, status: CreditsStatus | null | undefined) =>
  !paid && !!status;
