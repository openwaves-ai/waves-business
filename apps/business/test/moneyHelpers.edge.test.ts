import { describe, expect, it } from 'vitest';

import { advanceLeft } from '../src/lib/advanceLeftPure';
import { wageStatus } from '@waves/core';
import { teamWorkingDays } from '../src/lib/wageStatusPure';

describe('advanceLeft', () => {
  it('exact recovery is 0, over-recovery floors at 0, nothing taken leaves it all', () => {
    expect(advanceLeft(1_000n, 600n, 400n)).toBe(0n);
    expect(advanceLeft(1_000n, 0n, 0n)).toBe(1_000n);
    expect(advanceLeft(0n, 0n, 0n)).toBe(0n);
    expect(advanceLeft(1n, 0n, 2n)).toBe(0n);
  });
});

describe('wage status / working days boundaries', () => {
  const approved = (s: string, e: string) => ({
    memberId: 'a',
    startDay: s,
    endDay: e,
    status: 'approved' as const,
  });
  it('leave touching only the first or last day of the period counts; one day outside does not', () => {
    expect(
      wageStatus('a', '', [approved('2026-10-20', '2026-11-01')], '2026-11-01', '2026-11-07', []),
    ).toBe('leave');
    expect(
      wageStatus('a', '', [approved('2026-11-07', '2026-11-20')], '2026-11-01', '2026-11-07', []),
    ).toBe('leave');
    expect(
      wageStatus('a', '3', [approved('2026-11-08', '2026-11-20')], '2026-11-01', '2026-11-07', []),
    ).toBe('present');
    expect(
      wageStatus('a', '3', [approved('2026-10-01', '2026-10-31')], '2026-11-01', '2026-11-07', []),
    ).toBe('present');
  });
  it('whitespace and 0.0 worked days read as not marked; half a day is present', () => {
    expect(wageStatus('a', '  ', [], 's', 'e', [])).toBe('unmarked');
    expect(wageStatus('a', '0.0', [], 's', 'e', [])).toBe('unmarked');
    expect(wageStatus('a', '0.5', [], 's', 'e', [])).toBe('present');
  });
  it('teamWorkingDays counts distinct days inclusive of both ends, half counts, absent does not', () => {
    const m = (memberId: string, day: string, status: 'present' | 'half' | 'absent') => ({
      memberId,
      day,
      status,
    });
    const ids = new Set(['a', 'b']);
    const marks = [
      m('a', '2026-11-01', 'present'),
      m('b', '2026-11-01', 'half'),
      m('a', '2026-11-07', 'half'),
      m('a', '2026-11-08', 'present'),
      m('b', '2026-11-03', 'absent'),
      m('z', '2026-11-04', 'present'),
    ];
    expect(teamWorkingDays(marks, ids, '2026-11-01', '2026-11-07')).toBe(2);
    expect(teamWorkingDays([], ids, '2026-11-01', '2026-11-07')).toBe(0);
  });
});
