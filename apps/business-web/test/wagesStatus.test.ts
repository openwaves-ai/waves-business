import type { AttendanceMark, CalendarPayRule } from '@waves/core';
import { describe, expect, it } from 'vitest';

import { wagesStatus } from '../src/lib/company/wagesStatus';

const week = { start: '2026-12-21', end: '2026-12-27' };
const none: CalendarPayRule = { holidays: [], leave: [], paidHolidays: false, paidLeave: false };
const mark = (day: string, status: AttendanceMark['status'], memberId = 'm1') =>
  ({ id: day, memberId, day, status }) as unknown as AttendanceMark;
const of = (marks: AttendanceMark[], rule = none, from = week.start) =>
  wagesStatus(marks, 'm1', from, week.end, rule);

describe('wagesStatus', () => {
  it('does not call somebody absent when nobody marked them', () => {
    expect(of([])).toBe('unmarked');
    expect(of([mark('2026-12-22', 'absent', 'someone-else')])).toBe('unmarked');
    expect(of([mark('2026-12-01', 'absent')])).toBe('unmarked');
  });
  it('keeps absent for a person marked absent', () => {
    expect(of([mark('2026-12-22', 'absent')])).toBe('absent');
    expect(of([mark('2026-12-18', 'absent')], none, '2026-12-15')).toBe('absent');
  });
  it('shows present for any worked day and leave for approved leave', () => {
    expect(of([mark('2026-12-22', 'absent'), mark('2026-12-23', 'half')])).toBe('present');
    const leave = [
      {
        memberId: 'm1',
        startDay: '2026-12-22',
        endDay: '2026-12-23',
        status: 'approved',
        kind: 'other',
      },
    ] as unknown as CalendarPayRule['leave'];
    expect(of([], { ...none, leave })).toBe('leave');
  });
});
