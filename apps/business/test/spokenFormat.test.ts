import { describe, expect, it } from 'vitest';

import { compactMoney, shortDate } from '../src/lib/spokenFormat';

describe('spoken amounts and days', () => {
  it('drops a whole amount’s zero fraction and keeps a real one', () => {
    expect(compactMoney(1240000n, 'INR', 'en-IN')).toBe('₹12,400');
    expect(compactMoney(123456n, 'INR', 'en-IN')).toBe('₹1,234.56');
    expect(compactMoney(3500n, 'GBP', 'en-IN')).toBe('£35');
  });

  it('writes a calendar day without shifting it, and leaves anything else as it is', () => {
    expect(shortDate('2026-10-19', 'en-IN')).toBe('19 Oct');
    expect(shortDate('soon', 'en-IN')).toBe('soon');
  });
});
