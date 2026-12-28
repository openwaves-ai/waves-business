import { describe, expect, it, vi } from 'vitest';

import { legalUrl } from '../src/lib/legal';

// Hoisted above the import by vitest.

vi.mock('expo-web-browser', () => ({ openBrowserAsync: vi.fn() }));
vi.mock('../src/lib/observability', () => ({ reportHandled: vi.fn() }));

describe('legalUrl', () => {
  it('points at the site page in the app language', () => {
    expect(legalUrl('terms', 'en')).toBe('https://openwaves.ai/en/terms');
    expect(legalUrl('privacy', 'ar')).toBe('https://openwaves.ai/ar/privacy');
  });

  it('falls back to English for a language the site does not publish', () => {
    expect(legalUrl('terms', 'fr')).toBe('https://openwaves.ai/en/terms');
  });
});
