import { describe, expect, it } from 'vitest';

import { wageStatus } from '@waves/core';

import { teamWorkingDays } from '../src/lib/wageStatusPure';

const leave = (
  memberId: string,
  startDay: string,
  endDay: string,
  status = 'approved' as const,
) => ({
  memberId,
  startDay,
  endDay,
  status,
});

describe('wageStatus', () => {
  it('is absent only with a mark that says so, not marked without one, else present', () => {
    const span = ['2026-10-27', '2026-11-02'] as const;
    const absent = (memberId: string, day: string) => ({
      memberId,
      day,
      status: 'absent' as const,
    });
    expect(wageStatus('a', '', [], ...span, [absent('a', '2026-10-28')])).toBe('absent');
    expect(wageStatus('a', '0', [], ...span, [])).toBe('unmarked');
    expect(wageStatus('a', '', [], ...span, [absent('b', '2026-10-28')])).toBe('unmarked');
    expect(wageStatus('a', '', [], ...span, [absent('a', '2026-10-26')])).toBe('unmarked');
    expect(wageStatus('a', '4.5', [], ...span, [absent('a', '2026-10-28')])).toBe('present');
  });
  it('is leave when approved leave overlaps the period and no day was worked', () => {
    const l = [leave('a', '2026-11-02', '2026-11-05')];
    expect(wageStatus('a', '', l, '2026-10-27', '2026-11-02', [])).toBe('leave');
    expect(wageStatus('a', '5', l, '2026-10-27', '2026-11-02', [])).toBe('present');
    expect(wageStatus('b', '5', l, '2026-10-27', '2026-11-02', [])).toBe('present');
  });
  it('ignores pending leave and leave outside the period', () => {
    expect(
      wageStatus(
        'a',
        '3',
        [leave('a', '2026-10-28', '2026-10-28', 'pending' as never)],
        '2026-10-27',
        '2026-11-02',
        [],
      ),
    ).toBe('present');
    expect(
      wageStatus(
        'a',
        '3',
        [leave('a', '2026-11-03', '2026-11-04')],
        '2026-10-27',
        '2026-11-02',
        [],
      ),
    ).toBe('present');
  });
});

describe('teamWorkingDays', () => {
  it('counts distinct days with a present or half mark by the team', () => {
    const marks = [
      { memberId: 'a', day: '2026-10-27', status: 'present' as const },
      { memberId: 'b', day: '2026-10-27', status: 'half' as const },
      { memberId: 'a', day: '2026-10-28', status: 'absent' as const },
      { memberId: 'a', day: '2026-11-03', status: 'present' as const },
      { memberId: 'z', day: '2026-10-29', status: 'present' as const },
    ];
    expect(teamWorkingDays(marks, new Set(['a', 'b']), '2026-10-27', '2026-11-02')).toBe(1);
  });
});
