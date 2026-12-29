import { describe, expect, it } from 'vitest';

import { isolateIn } from '../src';

describe('isolateIn', () => {
  it('keeps a date together next to Latin text in a right-to-left line', () => {
    expect(isolateIn('ar', '29 ديسمبر')).toBe('\u206829 ديسمبر\u2069');
    expect(isolateIn('ar-AE', '29 ديسمبر')).toBe('\u206829 ديسمبر\u2069');
  });
  it('changes nothing in a left-to-right language', () => {
    for (const locale of ['en', 'hi', 'ta', 'en-IN'])
      expect(isolateIn(locale, '29 Dec')).toBe('29 Dec');
  });
});
