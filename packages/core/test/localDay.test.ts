import { afterEach, describe, expect, it } from 'vitest';

import { dayOf, localDay, workingCapital } from '../src/index';

const env = (globalThis as unknown as { process: { env: Record<string, string | undefined> } })
  .process.env;
const before = env.TZ;
afterEach(() => {
  if (before === undefined) delete env.TZ;
  else env.TZ = before;
});

/** 04:00 on 29 December in India, and 22:00 on 29 December in New York. */
const CASES = [
  ['Asia/Kolkata', '2026-12-28T22:30:00Z'],
  ['America/New_York', '2026-12-30T03:00:00Z'],
] as const;

describe.each(CASES)('the day in %s', (zone, stamp) => {
  it("is the person's own, not the first ten characters of the timestamp", () => {
    env.TZ = zone;
    expect(stamp.slice(0, 10)).not.toBe('2026-12-29');
    expect(localDay(new Date(stamp))).toBe('2026-12-29');
    expect(localDay(Date.parse(stamp))).toBe('2026-12-29');
    expect(dayOf(stamp)).toBe('2026-12-29');
  });

  it("follows the business's zone when one is given, wherever the device is", () => {
    env.TZ = 'UTC';
    expect(dayOf(stamp, zone)).toBe('2026-12-29');
  });

  it('starts working capital on the day the first record was made', () => {
    env.TZ = zone;
    const rule = { id: 'r', type: 'capital', direction: 'in', limitMinor: '1000', at: stamp };
    const { spent } = workingCapital({ rules: [rule] } as never, [
      { id: 'before', day: '2026-12-28', amount: 5n },
      { id: 'same', day: '2026-12-29', amount: 7n },
    ]);
    expect(spent).toBe(7n);
  });
});

describe('dayOf', () => {
  it('keeps a plain day, and gives nothing for no day', () => {
    env.TZ = 'America/New_York';
    expect(dayOf('2026-12-29')).toBe('2026-12-29');
    expect(dayOf('2026-12-29', 'Asia/Kolkata')).toBe('2026-12-29');
    expect(dayOf(null)).toBe('');
    expect(dayOf('not a time')).toBe('');
  });

  it('falls back to the device for a zone nobody can read', () => {
    env.TZ = 'Asia/Kolkata';
    expect(dayOf('2026-12-28T22:30:00Z', 'Mars/Base')).toBe('2026-12-29');
  });
});
