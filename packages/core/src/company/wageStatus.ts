/** Pay wages: each person's status for a period, the one rule of the phone and the web. */

export type WageStatus = 'present' | 'leave' | 'absent' | 'unmarked';

interface Mark {
  readonly memberId: string;
  readonly day: string;
  readonly status: 'present' | 'half' | 'absent';
}
interface Leave {
  readonly memberId: string;
  readonly startDay: string;
  readonly endDay: string;
  readonly status: 'pending' | 'approved' | 'rejected';
}

/**
 * `start` is the day the person is paid from, which can be before the period when earlier days are unpaid.
 * Present: any worked day. Leave: approved leave overlaps the period and no day was worked. Absent
 * needs a mark that says so: with no mark nobody has said anything yet, so it is "unmarked".
 */
export function wageStatus(
  memberId: string,
  workedDays: string,
  leave: readonly Leave[],
  start: string,
  end: string,
  marks: Iterable<Mark>,
): WageStatus {
  const worked = workedDays.trim() !== '' && Number(workedDays) !== 0;
  // Approved leave only matters when no day was worked: a part-leave week is still paid for the days worked.
  if (
    !worked &&
    leave.some(
      (l) =>
        l.memberId === memberId &&
        l.status === 'approved' &&
        l.startDay <= end &&
        l.endDay >= start,
    )
  )
    return 'leave';
  if (worked) return 'present';
  for (const m of marks)
    if (m.memberId === memberId && m.status === 'absent' && m.day >= start && m.day <= end)
      return 'absent';
  return 'unmarked';
}
