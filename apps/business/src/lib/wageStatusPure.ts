/** Pay wages: the team's working days for a period. Pure. */

interface Mark {
  readonly memberId: string;
  readonly day: string;
  readonly status: 'present' | 'half' | 'absent';
}

/** Days in the period on which at least one of these people was marked present or half. */
export function teamWorkingDays(
  marks: Iterable<Mark>,
  memberIds: ReadonlySet<string>,
  start: string,
  end: string,
): number {
  const days = new Set<string>();
  for (const m of marks)
    if (memberIds.has(m.memberId) && m.day >= start && m.day <= end && m.status !== 'absent')
      days.add(m.day);
  return days.size;
}
