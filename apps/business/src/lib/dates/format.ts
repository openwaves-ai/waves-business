/**
 * Dates and times as people read them, in the phone's format.
 *
 * `locale` is `useStrings().locale`: the app's language with the phone's
 * region (`hi-AE` for someone in Dubai reading Hindi), so day order, month
 * names and digits follow the phone. Times follow the phone's 12/24-hour
 * setting through `dateTimeFormat`. ISO strings stay for storage, keys, URLs
 * and the machine columns of exports; nothing a person reads is built by hand.
 *
 * A calendar day ('2026-12-01') is formatted at UTC so it never shifts a day
 * with the phone's time zone; an instant (a Date, epoch ms or a timestamp with
 * a time) is formatted in the phone's zone.
 */

import { dateTimeFormat } from '@/lib/dateTimeFormat';

export type When = Date | number | string;

const ISO_DAY = /^(\d{4})-(\d{2})-(\d{2})$/;

/** A calendar day as a UTC date, or null when it is not a real day. */
export function dayAsUtc(iso: string): Date | null {
  const m = ISO_DAY.exec(iso);
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(Date.UTC(y, mo - 1, d));
  return date.getUTCMonth() === mo - 1 && date.getUTCDate() === d ? date : null;
}

/** The date to format and whether it is a bare calendar day (formatted at UTC). */
function resolve(when: When): { date: Date; day: boolean } | null {
  if (typeof when === 'string') {
    if (ISO_DAY.test(when)) {
      const day = dayAsUtc(when);
      return day ? { date: day, day: true } : null; // 2026-02-30 is not a day, not 2 March
    }
    const t = Date.parse(when);
    return Number.isFinite(t) ? { date: new Date(t), day: false } : null;
  }
  const date = typeof when === 'number' ? new Date(when) : when;
  return Number.isFinite(date.getTime()) ? { date, day: false } : null;
}

/** Any date or time in the phone's format, with the given fields. Unreadable input comes back as written. */
export function formatWith(
  when: When,
  locale: string,
  options: Intl.DateTimeFormatOptions,
): string {
  const r = resolve(when);
  if (!r) return String(when);
  const opts = r.day && !options.timeZone ? { ...options, timeZone: 'UTC' } : options;
  try {
    return dateTimeFormat(locale, opts).format(r.date);
  } catch {
    return typeof when === 'string' ? when : r.date.toISOString().slice(0, 10);
  }
}

/** "1 Dec 2026" / "Dec 1, 2026". */
export function formatDay(when: When, locale: string): string {
  return formatWith(when, locale, { day: 'numeric', month: 'short', year: 'numeric' });
}

/** "1 Dec 2026, 9:05 pm" in the phone's format. */
export function formatDateTime(when: When, locale: string): string {
  return formatWith(when, locale, { dateStyle: 'medium', timeStyle: 'short' });
}
