import { describe, expect, it } from 'vitest';

import { previousMonthPrefix } from '@/lib/homeDashboard';

describe('previousMonthPrefix', () => {
  it('steps back one month, across a year', () => {
    expect(previousMonthPrefix('2026-09')).toBe('2026-08');
    expect(previousMonthPrefix('2026-10')).toBe('2026-09');
    expect(previousMonthPrefix('2026-01')).toBe('2025-12');
  });

  it('leaves something that is not a month alone', () => {
    expect(previousMonthPrefix('')).toBe('');
  });
});
