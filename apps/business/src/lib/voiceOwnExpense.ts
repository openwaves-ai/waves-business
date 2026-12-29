/**
 * The speaker's own expense, read from a sentence spoken inside a business.
 *
 * Pure, so the rules are tested apart from the screen: every amount is in the
 * business's currency, a spoken foreign currency is refused rather than
 * converted, and a sentence with no usable amount is nothing at all.
 */

import { parseMinorInput, type CurrencyCode } from '@waves/core';

import { parseVoiceExpenses } from '@/lib/voiceExpense';

export interface OwnExpenseDraft {
  /** Also the entry id, so a retried save writes the same entry. */
  readonly id: string;
  readonly amount: bigint;
  readonly note: string;
  readonly category: string | null;
}

export type OwnExpenseReading =
  | { readonly status: 'none' }
  | { readonly status: 'currency' }
  | {
      readonly status: 'ready';
      readonly drafts: OwnExpenseDraft[];
      /** The day that was said, or null for today. */
      readonly date: string | null;
    };

function minor(amount: number, currency: string): bigint | null {
  try {
    const value = parseMinorInput(String(amount), currency as CurrencyCode);
    return value > 0n ? value : null;
  } catch {
    return null;
  }
}

export function ownExpenseDrafts(
  sentence: string,
  currency: string,
  newId: () => string,
): OwnExpenseReading {
  const parsed = parseVoiceExpenses(sentence, []);
  const items = parsed.parts ?? parsed.items;
  if (items.some((item) => item.currency && item.currency !== currency)) {
    return { status: 'currency' };
  }
  const drafts = items.flatMap((item) => {
    const amount = minor(item.amountMajor, currency);
    return amount === null
      ? []
      : [{ id: newId(), amount, note: item.note.trim(), category: item.category }];
  });
  return drafts.length === 0
    ? { status: 'none' }
    : { status: 'ready', drafts, date: parsed.expenseDate };
}
