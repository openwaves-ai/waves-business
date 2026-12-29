import { describe, expect, it } from 'vitest';
import { matchesStatus, weekDays } from '../src/lib/companyAttendance';

describe('company attendance helpers', () => {
  it('returns Monday through Sunday for the selected week', () => {
    expect(weekDays('2026-10-30')).toEqual([
      '2026-10-26',
      '2026-10-27',
      '2026-10-28',
      '2026-10-29',
      '2026-10-30',
      '2026-10-31',
      '2026-11-01',
    ]);
  });
});

describe('status filter', () => {
  it('filters the list by mark; present covers half days, unmarked is no mark', () => {
    expect(matchesStatus('half', 'present')).toBe(true);
    expect(matchesStatus('half', 'half')).toBe(true);
    expect(matchesStatus('present', 'absent')).toBe(false);
    expect(matchesStatus(undefined, 'unmarked')).toBe(true);
    expect(matchesStatus('present', 'unmarked')).toBe(false);
  });
});

describe('pickedDay', () => {
  it('keeps the day the person tapped east of UTC+12 (New Zealand summer)', async () => {
    const before = process.env.TZ;
    process.env.TZ = 'Pacific/Auckland';
    try {
      const { pickedDay } = await import('../src/lib/companyAttendance');
      // The picker hands back the tapped day at the time of its starting value (local noon).
      const tapped = new Date(2026, 11, 9, 12, 0, 0);
      expect(pickedDay(tapped)).toBe('2026-12-09');
    } finally {
      process.env.TZ = before;
    }
  });
});
