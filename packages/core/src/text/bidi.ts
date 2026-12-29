import { isRtlLocaleTag } from '../company/printHtml';

/**
 * One part of a joined line ("1 KB · 29 ديسمبر", "Site A · 29 ديسمبر") kept in its own order.
 * In a right-to-left line the day number of a date would otherwise join the Latin text before it
 * and read "29 · 1 KB ديسمبر". Left-to-right languages get the text unchanged.
 */
export const isolateIn = (locale: string, text: string): string =>
  isRtlLocaleTag(locale) ? `\u2068${text}\u2069` : text;
