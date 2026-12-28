/**
 * Device re-test of #1875/#1876 (Android, 2026-11-26): the three that still failed, plus the
 * Review button label. Source checks where vitest cannot render (see vitest.config.ts).
 */

import { describe, expect, it } from 'vitest';

import { Language, STRINGS_BY_LANGUAGE } from '@/i18n';

describe('owes-you wording points the right way', () => {
  const hi = STRINGS_BY_LANGUAGE[Language.Hi];
  it('Hindi owes-you labels never say "you have to give"', () => {
    for (const text of [
      hi.misc.balanceOwesYou,
      hi.misc.settleLeftOwes,
      hi.misc.settleOwesYou,
      hi.voice.owesYou,
      hi.voice.ansTheyOweYou,
      hi.tabs.owesYou,
    ]) {
      expect(text).not.toMatch(/देना है|देने हैं/);
    }
  });
  it('owes-you and you-owe differ in every language', () => {
    for (const language of [Language.En, Language.Ta, Language.Hi, Language.Ar]) {
      const m = STRINGS_BY_LANGUAGE[language].misc;
      expect(m.balanceOwesYou).not.toBe(m.balanceOwes);
      expect(m.settleOwesYou).not.toBe(m.settleYouOweHeading);
    }
  });
});
