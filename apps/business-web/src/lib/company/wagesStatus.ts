import { workedDaysText, type AttendanceMark, type CalendarPayRule } from '@waves/core';

export type WagesStatus = 'present' | 'leave' | 'absent' | 'unmarked';

/**
 * What a person's period looks like on the wages page. Absent needs a mark that says so: with no
 * mark at all nobody has said anything yet, and the page must not say it for them.
 */
export function wagesStatus(
  marks: Iterable<AttendanceMark>,
  memberId: string,
  period: { readonly start: string; readonly end: string },
  /** The day this person is paid from; it can be before the period when earlier days are unpaid. */
  paidFrom: string,
  rule: CalendarPayRule,
): WagesStatus {
  const { start, end } = period;
  const mine = [...marks].filter((m) => m.memberId === memberId);
  const days = workedDaysText(mine, memberId, paidFrom, end, rule).trim();
  if (days !== '' && Number(days) !== 0) return 'present';
  const onLeave = rule.leave.some(
    (l) =>
      l.memberId === memberId && l.status === 'approved' && l.startDay <= end && l.endDay >= start,
  );
  if (onLeave) return 'leave';
  return mine.some((m) => m.status === 'absent' && m.day >= paidFrom && m.day <= end)
    ? 'absent'
    : 'unmarked';
}
