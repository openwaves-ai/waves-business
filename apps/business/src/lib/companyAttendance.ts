import { isoDate } from '@/lib/expenseDay';

/**
 * The day a date picker's answer means. The picker returns the tapped day in the phone's own time,
 * so it is read in local time: through UTC, a phone east of UTC+12 (New Zealand in summer, Tonga,
 * Samoa) got the day before the one tapped.
 */
export function pickedDay(picked: Date): string {
  return isoDate(picked);
}

export function weekDays(iso: string): string[] {
  const date = new Date(`${iso}T00:00:00Z`);
  const mondayOffset = (date.getUTCDay() + 6) % 7;
  date.setUTCDate(date.getUTCDate() - mondayOffset);
  return Array.from({ length: 7 }, (_, i) => {
    const day = new Date(date);
    day.setUTCDate(date.getUTCDate() + i);
    return day.toISOString().slice(0, 10);
  });
}

/** The attendance list's status filter. Present covers half days, as the Overview counts them. */
export function matchesStatus(
  mark: 'present' | 'half' | 'absent' | 'leave' | undefined,
  filter: 'present' | 'half' | 'absent' | 'leave' | 'unmarked',
): boolean {
  return filter === 'unmarked'
    ? !mark
    : filter === 'present'
      ? mark === 'present' || mark === 'half'
      : mark === filter;
}
