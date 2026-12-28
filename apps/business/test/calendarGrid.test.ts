/**
 * The month grid's arithmetic and localisation.
 *
 * These are the parts of the range calendar nobody can check by looking at a
 * screenshot: whether an Arabic reader's week opens on Saturday, whether the
 * lead blanks put the first of the month under the right column once it does,
 * and whether a date-only string survives a round trip in a time zone west of
 * Greenwich. Each of those has a wrong answer that looks perfectly plausible.
 */

import { describe, expect, it } from 'vitest';

import { gregorianFormatter } from '@/lib/calendarGrid';

describe('gregorianFormatter', () => {
  it('names the Gregorian month even where the locale prefers another calendar', () => {
    // `ar-SA` resolves to the Umm al-Qura Hijri calendar by default, which
    // would label a Gregorian grid with a month it is not showing.
    const formatter = gregorianFormatter('ar-SA', { month: 'long', year: 'numeric' });
    expect(formatter?.resolvedOptions().calendar).toBe('gregory');
  });
});
