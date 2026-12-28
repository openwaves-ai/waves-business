/**
 * Turning an activity row into a sentence.
 *
 * This lives outside both feed screens because there are two of them — the
 * cross-group tab and the tab on a group — and a feed that words the same
 * event two different ways is a feed people stop trusting. It was already
 * wrong once: the group tab rendered `verb` and `object_type` raw, so an
 * offline-sync conflict read "Ravi superseded expense_version", which names
 * a table rather than telling the person their edit was replaced.
 *
 * The actor is the point of the whole thing. On a shared ledger "Dinner was
 * edited" answers nothing — "Ravi edited Dinner" does. Written from the
 * reader's point of view, so their own actions read as "You".
 */

import { dateTimeFormat } from '@/lib/dateTimeFormat';

/**
 * `myStake` moved to @waves/core when the web grew a ledger that had to
 * answer the same question. Re-exported here so every screen that already asks
 * this file for it keeps asking this file for it.
 */
export { myStake, type StakeSides } from '@waves/core';

/**
 * "19m ago", "yesterday" — a localized relative time for a timeline entry.
 *
 * `Intl.RelativeTimeFormat` does the wording and the plural in every locale, and
 * `numeric: 'auto'` is what turns "1 day ago" into "yesterday". The unit is the
 * largest that leaves a count of at least one, so a three-hour-old event reads
 * in hours, not 180 minutes.
 *
 * Android's Hermes ships `Intl.DateTimeFormat`/`NumberFormat` but not always
 * `RelativeTimeFormat` — reaching for it there is a constructor on `undefined`,
 * which took the whole Activity screen down. So it is feature-detected, and when
 * it is missing the entry falls back to a short absolute date/time, which Hermes
 * always has. Degraded wording, never a crash.
 *
 * `now` is injectable so the two branches are testable without a live clock.
 */
/**
 * The heading over a day's worth of entries — "Today", "Yesterday", "Saturday",
 * then a plain date once the week is out.
 *
 * A feed of forty rows each stamped "3 days ago" is a list you have to read to
 * navigate; the same rows under day headings are a list you can skim. The
 * wording is `Intl`'s in every locale, and `RelativeTimeFormat` is
 * feature-detected for the same reason `relativeTime` detects it — Hermes does
 * not always ship it, and a missing constructor took this screen down once.
 *
 * The comparison is in calendar days in the phone's own timezone, not in
 * elapsed hours: something logged at 23:50 last night is "yesterday" at 00:10,
 * not "an hour ago" under today's heading.
 */
export function dayHeading(locale: string, iso: string, now: number = Date.now()): string {
  const parsed = Date.parse(iso);
  if (!Number.isFinite(parsed)) return iso;
  const when = new Date(parsed);
  const midnight = (date: Date): number =>
    new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const days = Math.round((midnight(new Date(now)) - midnight(when)) / 86_400_000);

  const RTF = Intl.RelativeTimeFormat as typeof Intl.RelativeTimeFormat | undefined;
  if ((days === 0 || days === 1) && typeof RTF === 'function') {
    return capitalize(locale, new RTF(locale, { numeric: 'auto' }).format(-days, 'day'));
  }
  if (days > 1 && days < 7) {
    return capitalize(locale, dateTimeFormat(locale, { weekday: 'long' }).format(when));
  }
  const sameYear = when.getFullYear() === new Date(now).getFullYear();
  return dateTimeFormat(locale, {
    day: 'numeric',
    month: 'long',
    ...(sameYear ? {} : { year: 'numeric' }),
  }).format(when);
}

/** "yesterday" → "Yesterday", in the locale's own casing rules. */
function capitalize(locale: string, value: string): string {
  const [first] = Array.from(value);
  return first ? first.toLocaleUpperCase(locale) + value.slice(first.length) : value;
}

export function relativeTime(
  locale: string,
  iso: string,
  now: number = Date.now(),
  // A pre-built formatter the caller can hand in. Constructing an
  // `Intl.RelativeTimeFormat` is dear, and a virtualized feed re-runs this per
  // row as it recycles — so a screen builds one per locale and passes it, the
  // same hoist the expense feed's date formatter uses. Omitted, it builds one.
  formatter?: Intl.RelativeTimeFormat,
): string {
  const parsed = Date.parse(iso);
  if (!Number.isFinite(parsed)) return iso;
  const seconds = Math.round((parsed - now) / 1000);
  const abs = Math.abs(seconds);

  const RTF = Intl.RelativeTimeFormat as typeof Intl.RelativeTimeFormat | undefined;
  const rtf =
    formatter ?? (typeof RTF === 'function' ? new RTF(locale, { numeric: 'auto' }) : undefined);
  if (rtf) {
    if (abs < 60) return rtf.format(Math.round(seconds), 'second');
    if (abs < 3600) return rtf.format(Math.round(seconds / 60), 'minute');
    if (abs < 86400) return rtf.format(Math.round(seconds / 3600), 'hour');
    if (abs < 604800) return rtf.format(Math.round(seconds / 86400), 'day');
    if (abs < 2629800) return rtf.format(Math.round(seconds / 604800), 'week');
    if (abs < 31557600) return rtf.format(Math.round(seconds / 2629800), 'month');
    return rtf.format(Math.round(seconds / 31557600), 'year');
  }

  // Fallback: a short absolute stamp. Same-year events drop the year.
  const withinYear = abs < 31557600;
  return dateTimeFormat(locale, {
    day: 'numeric',
    month: 'short',
    ...(withinYear ? {} : { year: 'numeric' }),
    hour: withinYear ? 'numeric' : undefined,
    minute: withinYear ? '2-digit' : undefined,
  }).format(new Date(Date.parse(iso)));
}
