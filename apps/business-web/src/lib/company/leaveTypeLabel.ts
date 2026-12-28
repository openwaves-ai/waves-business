import type { useCalendarStrings } from '@/lib/company/useCompanyStrings';

/** The starter leave types are stored by their English names; show them in the reader's language (as the phone does). */
export function leaveTypeLabel(
  name: string,
  s: Pick<ReturnType<typeof useCalendarStrings>, 'leaveCasual' | 'leaveSick' | 'leaveEarned'>,
): string {
  const key = name
    .trim()
    .toLowerCase()
    .replace(/ leave$/, '');
  if (key === 'casual') return s.leaveCasual;
  if (key === 'sick') return s.leaveSick;
  if (key === 'earned') return s.leaveEarned;
  return name;
}
