/**
 * The decisions behind "Link to a Waves user" that need no screen: which
 * channel a typed value is looked up on, who the sheet offers, and what the
 * server's one-word reasons say in the viewer's language.
 */

import { describe, expect, it, vi } from 'vitest';

import { Language, STRINGS_BY_LANGUAGE, type UiStrings } from '@/i18n';
import { channelFor, linkReasonText, matchPeople } from '@/lib/linkMember';

vi.mock('expo-localization', () => ({ getLocales: () => [{ languageCode: 'en' }] }));

const t = STRINGS_BY_LANGUAGE[Language.En];

describe('channelFor', () => {
  it('reads an address as email and six or more digits as a phone', () => {
    expect(channelFor('renny@example.com')).toBe('email');
    expect(channelFor(' +91 98765 43210 ')).toBe('phone');
    expect(channelFor('98765')).toBeNull();
    expect(channelFor('Renny')).toBeNull();
    expect(channelFor('@')).toBeNull();
  });
});

describe('matchPeople', () => {
  const people = [{ name: 'Arun Kumar' }, { name: 'Renny' }, { name: 'Priya' }];
  it('filters by name, case-blind, and returns everyone for an empty box', () => {
    expect(matchPeople('', people)).toEqual(people);
    expect(matchPeople('  ', people)).toEqual(people);
    expect(matchPeople('ARUN', people)).toEqual([{ name: 'Arun Kumar' }]);
    expect(matchPeople('nn', people)).toEqual([{ name: 'Renny' }]);
    expect(matchPeople('zed', people)).toEqual([]);
  });
});

describe('linkReasonText', () => {
  it('words every reason the server gives, and falls back to a plain failure', () => {
    expect(linkReasonText('GUEST', t)).toBe(t.link.guest);
    expect(linkReasonText('THAT_IS_YOU', t)).toBe(t.link.thatIsYou);
    expect(linkReasonText('RATE_LIMITED', t)).toBe(t.link.rateLimited);
    expect(linkReasonText('NOT_ALLOWED', t)).toBe(t.link.notAllowed);
    expect(linkReasonText('NOT_FOUND', t)).toBe(t.link.notFound);
    expect(linkReasonText('NOT_A_PLACEHOLDER', t)).toBe(t.link.placeTaken);
    expect(linkReasonText('NOT_CLAIMABLE', t)).toBe(t.link.placeTaken);
    expect(linkReasonText('ALREADY_DECIDED', t)).toBe(t.link.placeTaken);
    expect(linkReasonText('ACCOUNT_REQUIRED', t)).toBe(t.link.needsAccount);
    expect(linkReasonText('SOMETHING_NEW', t)).toBe(t.link.failed);
    expect(linkReasonText(undefined, t)).toBe(t.link.failed);
  });

  it('is worded in every language the app speaks', () => {
    for (const language of Object.values(Language)) {
      const strings = STRINGS_BY_LANGUAGE[language];
      for (const key of Object.keys(t.link) as (keyof UiStrings['link'])[]) {
        expect(strings.link[key], `${language}.link.${key}`).toBeTruthy();
      }
    }
  });
});
