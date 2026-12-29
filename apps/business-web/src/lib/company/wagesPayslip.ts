/** The payslip page is shared with the phone (`@waves/core`). */
export { renderPayslipHtml } from '@waves/core';

export interface SlipKey {
  readonly id: string;
  readonly memberId: string;
  readonly start: string;
  readonly end: string;
}

/** A slip only for a payment made in this session, in the period on screen, and already synced. */
export function syncedSlip<S extends SlipKey>(
  slips: ReadonlyMap<string, S>,
  memberId: string,
  range: { start: string; end: string },
  entries: readonly { id: string; pending?: boolean; deleted?: boolean }[],
): S | undefined {
  for (const slip of slips.values()) {
    if (slip.memberId !== memberId || slip.end < range.start || slip.start > range.end) continue;
    const entry = entries.find((e) => e.id === slip.id);
    if (entry && !entry.pending && !entry.deleted) return slip;
  }
  return undefined;
}
