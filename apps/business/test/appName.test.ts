/**
 * The app in the reader's hand is "Waves Business". "Waves" alone is the personal app or the account
 * both apps share, so a text may say it only when it means one of those.
 */

import { describe, expect, it, vi } from 'vitest';

import { companyErrorText, marketStrings } from '@waves/core';

vi.mock('expo-localization', () => ({ getLocales: () => [{ languageCode: 'en' }] }));

const { LANGUAGES, STRINGS_BY_LANGUAGE } = await import('../src/i18n');

/** Texts that may say "Waves" alone, and why. */
const ALLOWED: Readonly<Record<string, string>> = {
  'company.agentsEmpty': "the name of the connector in Claude and ChatGPT, which is still 'Waves'",
  'companyVendors.wavesId': 'the shared account id',
  'companyVendors.helpId': 'finds the shared Waves account of a vendor',
  'family.joinNeedsPhoneBody': 'the shared Waves account',
  'family.phoneTaken': 'the shared Waves account',
  'family.refusalNeedsAccount': 'the shared Waves account',
  'signIn.phoneServerErrors.phoneTaken': 'the shared Waves account',
  'signIn.accountTakenTitle': 'the shared Waves account',
  'person.discoveryIntro': 'people are found by their shared account, in both apps',
  'connectedApps.rowHint': 'an assistant is connected to the shared account',
  'connectedApps.intro': 'an assistant is connected to the shared account',
  'connectedApps.confirmBody': 'an assistant is connected to the shared account',
  'connectedApps.emptyBody': 'an assistant is connected to the shared account',
  'connectedApps.scopeOther': 'an assistant is connected to the shared account',
  'misc.linkNoLongerWorksBody': 'names the personal Waves app on purpose',
  'purchases.proMonthly': 'a plan bought in the personal Waves app',
  'purchases.proYearly': 'a plan bought in the personal Waves app',
  'privacy.servicesBody': 'names both apps on purpose',
  'privacy.deleteGoesBody': 'names both apps on purpose',
  'privacy.deleteShared': 'names the personal Waves app on purpose',
  'privacy.deleteStaysBody': 'names the Waves app on purpose',
};

function leaves(node: unknown, path = ''): [path: string, text: string][] {
  if (typeof node === 'string') return [[path, node]];
  if (!node || typeof node !== 'object') return [];
  return Object.entries(node).flatMap(([key, value]) =>
    leaves(value, path ? `${path}.${key}` : key),
  );
}

const ALONE = /\bWaves\b(?! Business)/;

describe('the name of the app', () => {
  it.each(LANGUAGES)('is Waves Business in every text (%s)', (language) => {
    const wrong = leaves(STRINGS_BY_LANGUAGE[language])
      .filter(([path, text]) => ALONE.test(text) && !(path in ALLOWED))
      .map(([path, text]) => `${path}: ${text}`);
    expect(wrong).toEqual([]);
  });

  it('has no exception that is no longer needed', () => {
    const used = new Set(
      LANGUAGES.flatMap((language) => leaves(STRINGS_BY_LANGUAGE[language]))
        .filter(([, text]) => ALONE.test(text))
        .map(([path]) => path),
    );
    expect(Object.keys(ALLOWED).filter((path) => !used.has(path))).toEqual([]);
  });

  it.each(LANGUAGES)('is Waves Business in the shared company texts (%s)', (language) => {
    const blocked = companyErrorText('COMPANY_BLOCKED', language);
    expect(blocked).toContain('Waves Business');
    for (const [, text] of leaves(marketStrings[language])) expect(text).not.toMatch(ALONE);
  });
});
