/**
 * The calendar day a person means, `YYYY-MM-DD`.
 *
 * A timestamp is stored in UTC, so its first ten characters are the UTC day: at
 * 04:00 in India that is yesterday, and at 22:00 in New York it is tomorrow. Every
 * day that is shown, or saved as a day, goes through here instead.
 */

const two = (n: number): string => String(n).padStart(2, '0');

/** The day of an instant on this device's clock; today without one. */
export function localDay(when: number | Date = new Date()): string {
  const d = typeof when === 'number' ? new Date(when) : when;
  return `${String(d.getFullYear()).padStart(4, '0')}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
}

/**
 * The day of a stored value: a plain day is returned as it is, a timestamp becomes
 * its day on this device, or in `timeZone` when the day belongs to a business.
 * A zone this device cannot read counts as the device's own. Unreadable input gives ''.
 */
export function dayOf(value: string | null | undefined, timeZone?: string | null): string {
  if (!value) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const at = Date.parse(value);
  if (!Number.isFinite(at)) return '';
  if (timeZone) {
    try {
      const parts = new Intl.DateTimeFormat('en-US-u-ca-gregory-nu-latn', {
        timeZone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).formatToParts(new Date(at));
      const part = (type: string): string => parts.find((p) => p.type === type)?.value ?? '';
      const day = `${part('year').padStart(4, '0')}-${part('month')}-${part('day')}`;
      if (/^\d{4}-\d{2}-\d{2}$/.test(day)) return day;
    } catch {
      // Fall through to the device's own day.
    }
  }
  return localDay(at);
}
