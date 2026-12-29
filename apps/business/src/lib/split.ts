/**
 * The numbers somebody types into a shares, percent or exact split.
 *
 * `@waves/core` takes integers — whole weights, and basis points that sum to
 * exactly 10000. A person types text, and text is where the gap is: "33.33" is
 * 3333 basis points, "" is a field they have not reached yet, and "1.5" is a
 * share count that does not exist. Keeping the parsing here means the screen
 * holds what was typed and nothing else, and that the rules can be tested
 * without a keyboard.
 *
 * Nothing here rounds silently. A percentage with three decimal places is
 * refused rather than trimmed, because trimming it would put a number in the
 * ledger that nobody chose.
 */

import { parseMinorInput, type CurrencyCode } from '@waves/core';

export enum SplitKind {
  Equal = 'equal',
  Shares = 'shares',
  Percent = 'percent',
  Exact = 'exact',
}

/** What a weighted split kind holds: one line of text per member. */
export type SplitEntries = Record<string, string>;

/** Up to three digits, then at most two decimal places. */
const PERCENT = /^(?:\d{1,3}|\d{0,3}\.\d{1,2})$/;

/**
 * Shares: not so many digits that the field stops being one, and at most two
 * decimal places — half a share is a real, common thing to type ("1.5"), a
 * third decimal place is not ("1.333").
 */
const WEIGHT = /^(?:\d{1,9}|\d{0,9}\.\d{1,2})$/;

/** `@waves/core`'s own ceiling on a shares weight — kept in step so a value
 *  the field accepts is never one the write and sync handlers then refuse. */
const MAX_SHARE_WEIGHT = 1_000_000;

/**
 * One typed entry as a number — basis points for percent, a weight for shares.
 *
 * An empty field is 0, not an error: it is somebody mid-way through filling the
 * form, and the totals below will say what is still missing. Anything actually
 * malformed comes back as `null`.
 */
export function parseEntry(kind: 'shares' | 'percent', text: string): number | null {
  // A shares field takes a decimal keypad, and some locales' decimal keypad
  // types "," rather than ".". Only the first comma is swapped — "1,,5" is
  // still typo'd, not a number — so WEIGHT still refuses it.
  const value = kind === 'shares' ? text.trim().replace(',', '.') : text.trim();
  if (value === '' || value === '.') return 0;

  if (kind === 'shares') {
    if (!WEIGHT.test(value)) return null;
    const weight = Number(value);
    return weight <= MAX_SHARE_WEIGHT ? weight : null;
  }

  if (!PERCENT.test(value)) return null;
  const percent = Number(value);
  if (!Number.isFinite(percent) || percent > 100) return null;
  // × 100 in decimal, not in floating point: 0.29 * 10000 is 2899.9999999999995.
  const [whole = '0', fraction = ''] = value.split('.');
  return Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
}

/** Basis points back into a field: 3333 reads "33.33", 2500 reads "25". */
export function formatEntry(kind: 'shares' | 'percent', value: number): string {
  if (kind === 'shares') return String(value);
  const whole = Math.trunc(value / 100);
  const fraction = value % 100;
  if (fraction === 0) return String(whole);
  return `${whole}.${String(fraction).padStart(2, '0')}`.replace(/0$/, '');
}

/**
 * The integers `computeShares` wants, for the people actually in the split.
 *
 * Members who were unchecked keep their text — unchecking somebody should not
 * throw away what was typed for them — but they are not passed on, because a
 * weight for a non-participant is rejected downstream.
 */
export function entryValues(
  kind: 'shares' | 'percent',
  entries: SplitEntries,
  participants: readonly string[],
): Record<string, number> {
  const values: Record<string, number> = {};
  for (const id of participants) {
    values[id] = parseEntry(kind, entries[id] ?? '') ?? 0;
  }
  return values;
}

/**
 * The typed exact amounts, as the minor units `computeShares` takes.
 *
 * Unlike shares and percent, an exact split is money — so the text is read with
 * the same currency-aware parser the amount fields use, and a currency with no
 * minor unit gets no decimals for free. An empty field is zero: somebody
 * part-way through, whom {@link exactRemainder} will tell what is still owed.
 *
 * Only participants are passed on. Unticking somebody keeps their text, because
 * throwing away a typed figure on a mis-tap is the kind of loss nobody forgives,
 * but an amount for a non-participant is rejected downstream.
 */
export function exactValues(
  entries: SplitEntries,
  participants: readonly string[],
  currency: string,
): Record<string, bigint> {
  const values: Record<string, bigint> = {};
  for (const id of participants) {
    values[id] = parseMinorInput(entries[id] ?? '', currency as CurrencyCode);
  }
  return values;
}
