import { format, isolateIn, money, type CurrencyCode, type FormatOptions } from '@waves/core';

/**
 * An amount as text, for a row or inside a sentence. In Arabic it is kept in its own order: after
 * an Arabic word the bare "₹583.00" would show its sign behind the number.
 */
export function moneyText(
  minor: bigint,
  currency: string,
  locale: string,
  options?: Omit<FormatOptions, 'locale'>,
): string {
  return isolateIn(locale, format(money(minor, currency as CurrencyCode), { ...options, locale }));
}
