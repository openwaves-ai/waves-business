/**
 * The arithmetic and the localisation behind a month grid, with no React and no
 * React Native in sight.
 *
 * {@link RangeCalendar} draws the grid; everything that could be silently wrong
 * about it lives here instead, where a test can hold it. Two things in
 * particular are worth pinning down rather than eyeballing on a device: which
 * weekday a week opens on (Saturday in Cairo, Sunday in Chennai and Riyadh,
 * Monday in Dubai and Berlin — get it wrong and every row is off by a column),
 * and which calendar system the labels name.
 *
 * Every day here is anchored at local noon. A calendar day is not an instant:
 * anchoring at midnight puts a day within an hour of the boundary that daylight
 * saving moves, and noon is the one hour of the day no time zone shift has ever
 * crossed.
 */

import { dateTimeFormat } from '@/lib/dateTimeFormat';

/**
 * A date formatter in the reader's language, pinned to the Gregorian calendar.
 *
 * The grid is built out of JavaScript `Date`, which knows only Gregorian months
 * and Gregorian day numbers. Left alone, `Intl` labels that grid with whatever
 * calendar the locale prefers — `ar-SA` resolves to the Umm al-Qura Hijri
 * calendar — and a Hijri month name written over a Gregorian grid names
 * something the grid is not. Pinning the label to the calendar the grid is
 * actually drawn in keeps the two telling the same story; the language, and
 * with it the numbering system, still belongs to the reader.
 *
 * A phone whose engine refuses the option, or the locale, gets the next best
 * formatter rather than an exception — these are captions, not computations.
 */
export function gregorianFormatter(
  locale: string,
  options: Intl.DateTimeFormatOptions,
): Intl.DateTimeFormat | null {
  try {
    return dateTimeFormat(locale, { ...options, calendar: 'gregory' });
  } catch {
    try {
      return dateTimeFormat(locale, options);
    } catch {
      return null;
    }
  }
}
