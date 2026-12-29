/** How the voice answers write an amount and a day: a sentence, not a column. */
import { format, formatParts, money } from '@waves/core';

import { dateTimeFormat } from '@/lib/dateTimeFormat';

/** "₹12,400", not "₹12,400.00": a sentence, not a column. */
export function compactMoney(minor: bigint, currency: string, locale: string): string {
  const parts = formatParts(money(minor, currency), { locale });
  return /^[.,٫]?[0٠]*$/u.test(parts.fraction)
    ? `${parts.lead}${parts.trail}`
    : format(money(minor, currency), { locale });
}

function utcDate(iso: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  return m ? new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))) : null;
}

function safeIntl(
  locale: string,
  options: Intl.DateTimeFormatOptions,
  date: Date,
  fallback: string,
): string {
  try {
    return dateTimeFormat(locale, { ...options, timeZone: 'UTC' }).format(date);
  } catch {
    return fallback;
  }
}

/** "19 Oct" in the person's locale, from a calendar date with no timezone shift. */
export function shortDate(iso: string, locale: string): string {
  const date = utcDate(iso);
  return date ? safeIntl(locale, { day: 'numeric', month: 'short' }, date, iso) : iso;
}
