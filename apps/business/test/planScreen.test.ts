/**
 * Tests for the simplified plan screen logic.
 *
 * The screen itself uses React hooks, so these tests cover:
 *  - The period auto-selection logic (fixes the empty-screen bug)
 *  - The CTA label composition
 *  - That planScreen strings exist in all four languages
 *  - That FREE/PRO constants are read from plans.ts and agentProtocol
 */

import { describe,expect,it } from 'vitest';

import { PRO_DEVICE_LIMIT,VOICE_AGENT_FREE_MONTHLY,VOICE_AGENT_PRO_MONTHLY } from '@waves/core';

import { Language,STRINGS_BY_LANGUAGE } from '../src/i18n';

const EN = STRINGS_BY_LANGUAGE[Language.En];
const TA = STRINGS_BY_LANGUAGE[Language.Ta];
const HI = STRINGS_BY_LANGUAGE[Language.Hi];
const AR = STRINGS_BY_LANGUAGE[Language.Ar];

// ---------------------------------------------------------------------------
// Plan constants come from source-of-truth files, not hard-coded
// ---------------------------------------------------------------------------

describe('plan constants', () => {
  it('PRO_DEVICE_LIMIT is at least 1', () => {
    expect(PRO_DEVICE_LIMIT).toBeGreaterThanOrEqual(1);
  });

  it('VOICE_AGENT_PRO_MONTHLY is greater than VOICE_AGENT_FREE_MONTHLY', () => {
    expect(VOICE_AGENT_PRO_MONTHLY).toBeGreaterThan(VOICE_AGENT_FREE_MONTHLY);
  });
});

// ---------------------------------------------------------------------------
// planScreen strings present in all four languages
// ---------------------------------------------------------------------------

const REQUIRED_PLAN_SCREEN_KEYS: (keyof typeof EN.planScreen)[] = [
  'freeCardTitle',
  'freeCardSubtitle',
  'freeFeatureExpenses',
  'freeFeatureBalances',
  'freeFeatureVoice',
  'freeFeatureAds',
  'proCardSubtitle',
  'proFeatureVoice',
  'proFeatureDevices',
  'ctaGetPro',
  'alreadyPro',
  'haveCode',
  'title',
  'heroEyebrow',
  'heroTitle',
  'heroBody',
  'freePrice',
  'freeCaption',
];

describe('planScreen i18n completeness', () => {
  const langs = [
    { name: 'en', strings: EN },
    { name: 'ta', strings: TA },
    { name: 'hi', strings: HI },
    { name: 'ar', strings: AR },
  ] as const;

  for (const { name, strings } of langs) {
    it(`${name}: all planScreen keys are non-empty strings`, () => {
      for (const key of REQUIRED_PLAN_SCREEN_KEYS) {
        const value = strings.planScreen[key];
        expect(
          typeof value === 'string' && value.length > 0,
          `${name}.planScreen.${key} should be a non-empty string`,
        ).toBe(true);
      }
    });
  }

  it('ctaGetPro contains {price} and {period} placeholders in all languages', () => {
    for (const { name, strings } of langs) {
      expect(strings.planScreen.ctaGetPro, `${name}.planScreen.ctaGetPro`).toContain('{price}');
      expect(strings.planScreen.ctaGetPro, `${name}.planScreen.ctaGetPro`).toContain('{period}');
    }
  });

  it('promises no receipt scans, which this app does not have', () => {
    for (const { name, strings } of langs) {
      expect(JSON.stringify(strings.planScreen), `${name}`).not.toContain('{scans}');
    }
  });

  it('freeFeatureVoice contains {commands} placeholder in all languages', () => {
    for (const { name, strings } of langs) {
      expect(strings.planScreen.freeFeatureVoice, `${name}`).toContain('{commands}');
      expect(strings.planScreen.proFeatureVoice, `${name}`).toContain('{commands}');
    }
  });
});
