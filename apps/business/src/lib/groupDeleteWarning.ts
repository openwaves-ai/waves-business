/**
 * The body of the "delete this group?" confirmation (A64).
 *
 * Pulled out of the screen so the wording can be tested without a device: this
 * dialog is the only thing standing between an admin and a record that goes for
 * everyone, so what it says is worth pinning down.
 */

import { plural, type PluralForms } from '@/i18n';
import type { DialogRow } from '@/lib/dialogQueue';

/**
 * How many open debts the warning spells out before it starts counting the
 * rest. Four is enough to make the loss feel like a list of real people rather
 * than a number, and short enough that the alert still fits on a phone.
 */
export const MAX_DELETE_DEBT_LINES = 4;

export interface GroupDeleteWarningStrings {
  readonly deleteBody: string;
  readonly deleteUnsettledIntro: string;
  readonly deleteUnsettledWarning: string;
  readonly deleteMoreDebts: PluralForms;
}

/** What the confirmation is handed: a title's worth of prose, then the ledger. */
export interface GroupDeleteWarning {
  readonly body: string;
  /** The open debts, at most {@link MAX_DELETE_DEBT_LINES} of them. */
  readonly rows: readonly DialogRow[];
  /** "and 3 more", when there were more debts than rows. */
  readonly moreRows?: string;
  /** The line that says the loss is everybody's, not only the admin's. */
  readonly note?: string;
}

/**
 * The parts of the "delete this group?" confirmation.
 *
 * It used to return one string, because a native alert could be told nothing
 * else — so four real debts, names and rupee amounts, arrived as a paragraph.
 * The app's own dialog takes rows, so the amounts are handed over as money and
 * drawn as money (A66); what is left here is the wording and the arithmetic of
 * how many to show, which is the part worth pinning down without a device.
 */
export function groupDeleteWarning(params: {
  readonly groupSettled: boolean;
  readonly debts: readonly DialogRow[];
  readonly locale: string;
  readonly text: GroupDeleteWarningStrings;
}): GroupDeleteWarning {
  if (params.groupSettled) return { body: params.text.deleteBody, rows: [] };

  const rows = params.debts.slice(0, MAX_DELETE_DEBT_LINES);
  const unnamed = params.debts.length - rows.length;
  return {
    // The lead-in belongs to the list, so it is the last thing said before it.
    body: `${params.text.deleteBody}

${params.text.deleteUnsettledIntro}`,
    rows,
    moreRows: unnamed > 0 ? plural(params.locale, unnamed, params.text.deleteMoreDebts) : undefined,
    note: params.text.deleteUnsettledWarning,
  };
}
