import { afterEach, describe, expect, it } from 'vitest';

import { dateTimeFormat } from '../src/lib/dateTimeFormat';
import { setPhoneClockForTests, withPhoneClock } from '../src/lib/dates/clock';
import { dayAsUtc, formatDateTime, formatDay } from '../src/lib/dates/format';

afterEach(() => setPhoneClockForTests(undefined));

// 21:05 local time on 1 Dec 2026, whatever zone the test runs in.
const evening = new Date(2026, 11, 1, 21, 5);

describe('the phone clock', () => {
  it('applies to every formatter that shows an hour, and to none that does not', () => {
    setPhoneClockForTests(true);
    expect(dateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' }).format(evening)).toBe(
      '21:05',
    );
    expect(withPhoneClock({ day: 'numeric' })).toEqual({ day: 'numeric' });
    expect(withPhoneClock({ timeStyle: 'short' })).toEqual({
      timeStyle: 'short',
      hourCycle: 'h23',
    });
    // A caller that pins the cycle itself keeps it.
    expect(withPhoneClock({ hour: 'numeric', hour12: true })).toEqual({
      hour: 'numeric',
      hour12: true,
    });
  });
});

describe('dates in the phone format', () => {
  it('formats Arabic, Hindi and Tamil through Intl', () => {
    for (const locale of ['ar', 'hi-IN', 'ta-IN']) {
      const out = formatDay('2026-12-01', locale);
      expect(out).not.toMatch(/2026-12-01|Dec/);
    }
  });
  it('formats a date with a time in the phone clock', () => {
    setPhoneClockForTests(true);
    expect(formatDateTime(evening, 'en-IN')).toMatch(/21:05/);
  });
  it('gives unreadable input back as written', () => {
    expect(formatDay('2026-02-30', 'en-IN')).toBe('2026-02-30');
    expect(formatDay('soon', 'en-IN')).toBe('soon');
    expect(dayAsUtc('2026-02-28')?.toISOString()).toBe('2026-02-28T00:00:00.000Z');
    expect(dayAsUtc('2026-02-29')).toBeNull();
  });
});
