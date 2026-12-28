/** Dates on company pages: the month in words, so 03/12 is never read two ways, in the app's language. */

/** Named parts, not `dateStyle`: its medium form is all digits in Arabic. */
const DAY = { day: 'numeric', month: 'short', year: 'numeric' } as const;

/** "3 Dec 2026", for a calendar day (YYYY-MM-DD) or a moment. */
export function formatDay(iso: string, locale: string): string {
  const day = iso.length === 10;
  return new Intl.DateTimeFormat(locale, {
    ...DAY,
    // A calendar day has no time zone: read and written in the same one, it never slips by a day.
    ...(day ? { timeZone: 'UTC' } : null),
  }).format(new Date(day ? `${iso}T00:00:00Z` : iso));
}

/** "3 Dec 2026, 4:05 pm", for a moment. */
export function formatMoment(at: string | number, locale: string): string {
  return new Intl.DateTimeFormat(locale, {
    ...DAY,
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(at));
}
