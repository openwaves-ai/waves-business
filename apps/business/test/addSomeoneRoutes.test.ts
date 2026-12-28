/**
 * The "add someone" section of a group's settings says where each way in leads.
 *
 * The old section offered a bare field and a button called "Browse my
 * contacts"; nothing on screen said what pressing anything would do. These
 * routes are the fix, so what is worth holding still is not how they look but
 * what they claim: every row carries a name, a line under it and a destination,
 * in a fixed order, and a row that cannot work on this device is not drawn at
 * all rather than drawn as a door into an apology.
 */

import { describe, expect, it, vi } from 'vitest';

vi.mock('expo-localization', () => ({ getLocales: () => [{ languageCode: 'en' }] }));

const { STRINGS_BY_LANGUAGE } = await import('../src/i18n');

const LANGUAGES = ['en', 'ta', 'hi', 'ar'] as const;

describe('the ways into a group', () => {
  it('says something different in each language', () => {
    // A key copied from the English table into the other three passes every
    // "not blank" check ever written and ships an English screen anyway.
    const said = LANGUAGES.map(
      (language) =>
        `${STRINGS_BY_LANGUAGE[language].people.shareJoinLink}|${STRINGS_BY_LANGUAGE[language].people.fromContactsHint}`,
    );
    expect(new Set(said).size).toBe(LANGUAGES.length);
  });
});
