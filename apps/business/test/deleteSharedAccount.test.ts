import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it, vi } from 'vitest';

vi.mock('expo-localization', () => ({ getLocales: () => [{ languageCode: 'en' }] }));

const { STRINGS_BY_LANGUAGE } = await import('../src/i18n');

/** Deleting here deletes the one account both apps share, so the screens must say so first. */
describe('deleting the shared account', () => {
  it('names the Waves app in every language', () => {
    const texts = Object.values(STRINGS_BY_LANGUAGE).map((t) => t.privacy.deleteShared);
    for (const text of texts) expect(text).toMatch(/Waves(?! Business)/);
    expect(new Set(texts).size).toBe(4);
  });

  it.each([
    'src/app/settings/delete-account.tsx',
    '../business-web/src/app/settings/delete-account/page.tsx',
  ])('%s says it before the confirm word', (file) => {
    const source = readFileSync(join(__dirname, '..', file), 'utf8');
    const warning = source.indexOf('{t.privacy.deleteShared}');
    expect(warning).toBeGreaterThan(0);
    expect(warning).toBeLessThan(source.indexOf('{t.privacy.deleteConfirmLabel}'));
  });
});
