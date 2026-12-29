import { wageStatus, workedDaysText, type AttendanceMark, type CalendarPayRule } from '@waves/core';

/** What a person's days look like on the wages page, by the rule the phone uses too. */
export function wagesStatus(
  marks: Iterable<AttendanceMark>,
  memberId: string,
  /** The day this person is paid from; it can be before the period when earlier days are unpaid. */
  from: string,
  end: string,
  rule: CalendarPayRule,
) {
  const mine = [...marks].filter((m) => m.memberId === memberId);
  const worked = workedDaysText(mine, memberId, from, end, rule);
  return wageStatus(memberId, worked, rule.leave, from, end, mine);
}
