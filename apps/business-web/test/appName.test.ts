/**
 * The app in the reader's hand is "Waves Business". "Waves" alone is the personal app or the account
 * both apps share, so a text may say it only when it means one of those.
 */

import { describe, expect, it } from 'vitest';

import { LANGUAGES, STRINGS_BY_LANGUAGE } from '../src/i18n';

/** Texts that may say "Waves" alone, and why. */
const ALLOWED: Readonly<Record<string, string>> = {
  'company.settings.agentsEmpty':
    "the name of the connector in Claude and ChatGPT, which is still 'Waves'",
  'company.vendors.wavesId': 'the shared account id',
  'company.vendors.helpId': 'finds the shared Waves account of a vendor',
  'groupsFamily.refusalNeedsAccount': 'the shared Waves account',
  'groupsFamily.refusalNeedsPhone': 'the shared account and the personal Waves app',
  'groupsFamily.joinNeedsPhoneBody': 'the shared account and the personal Waves app',
  'join.linkBrokenBody': 'names the personal Waves app on purpose',
  'join.takenTitle': 'the shared Waves account',
  'privacy.deleteShared': 'names the personal Waves app on purpose',
  'privacy.deleteStaysBody': 'names the Waves app on purpose',
  'privacy.servicesBody': 'names both apps on purpose',
  'connectedApps.intro': 'an assistant is connected to the shared account',
  'connectedApps.confirmBody': 'an assistant is connected to the shared account',
  'connectedApps.emptyBody': 'an assistant is connected to the shared account',
  'discovery.discoveryIntro': 'people are found by their shared account, in both apps',
  'dash.doorSub': 'the shared Waves account',
  'developers.intro': 'the data of the shared account, through the Waves API',
  'developers.notConfiguredBody': 'the Waves API',
  'notifications.footnote': 'names both apps on purpose',
  'unsubscribe.body': 'one address list for both apps: the button stops the emails of both',
  'unsubscribe.doneBody': 'one address list for both apps: the emails of both have stopped',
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
});
