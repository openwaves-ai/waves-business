import { describe, expect, it } from 'vitest';

import { recogniserLocale } from '@/lib/dictation';
import { Language } from '@/i18n';

describe('recogniserLocale', () => {
  const support = {
    locales: ['en-US', 'ta-IN', 'hi-IN', 'ar-SA'],
    installed: ['en-US', 'hi-IN'],
  };
  it('listens in the app language when the phone supports it online', () => {
    expect(recogniserLocale(Language.Ta, 'ta-IN', support, true)).toBe('ta-IN');
    expect(recogniserLocale(Language.Ar, 'ar-AE', support, true)).toBe('ar-SA');
  });
  it('offline needs an installed pack, else falls back to English', () => {
    expect(recogniserLocale(Language.Hi, 'hi-IN', support, false)).toBe('hi-IN');
    expect(recogniserLocale(Language.Ta, 'ta-IN', support, false)).toBe('en-IN');
  });
  it('keeps English when unsure, and for English', () => {
    expect(recogniserLocale(Language.Ta, 'ta-IN', null, true)).toBe('en-IN');
    expect(recogniserLocale(Language.En, 'en-GB', support, true)).toBe('en-GB');
  });
});
