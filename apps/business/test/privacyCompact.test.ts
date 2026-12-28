/**
 * The privacy screen is the standard design: a plain header and a few cards of
 * one-line rows, with the long policy text behind a sheet. Nothing it used to
 * offer was lost. The source is pinned rather than mounting the native screen.
 */

import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it, vi } from 'vitest';

vi.mock('expo-localization', () => ({ getLocales: () => [{ languageCode: 'en' }] }));

const { STRINGS_BY_LANGUAGE } = await import('../src/i18n');

const SCREEN = readFileSync(join(process.cwd(), 'src/app/settings/privacy.tsx'), 'utf8');

describe('privacy screen', () => {
  it('uses the standard components and none of its own chrome', () => {
    for (const part of [
      '<PlainHeader',
      '<StandardCard',
      '<SectionHeader',
      '<ListRow',
      '<RowTile',
    ]) {
      expect(SCREEN).toContain(part);
    }
    expect(SCREEN).not.toContain('LinearGradient');
    expect(SCREEN).not.toContain('ShieldArt');
    expect(SCREEN).not.toContain('PointArt');
    expect(SCREEN).not.toContain('SOFT_CARD');
    expect(SCREEN).not.toMatch(/#[0-9A-Fa-f]{6}/);
  });

  it('keeps every route and control', () => {
    for (const route of [
      '/settings/discovery',
      '/settings/blocked',
      '/settings/network-activity',
      '/settings/export',
      '/settings/feedback',
      '/settings/licenses',
    ]) {
      expect(SCREEN).toContain(`'${route}'`);
    }
    expect(SCREEN).not.toMatch(/adChoices|openAdPrivacy/);
    expect(SCREEN).toContain('t.privacy.blockedNone');
    expect(SCREEN).toContain('{session ? (');
  });

  it('lists all seven policy points as rows and opens their text in a sheet', () => {
    for (const id of [
      'store',
      'protect',
      'device',
      'services',
      'analytics',
      'retention',
      'choices',
    ]) {
      expect(SCREEN).toContain(`id: '${id}'`);
      expect(SCREEN).toContain(`t.privacy.${id}Body`);
    }
    expect(SCREEN).toContain('<Sheet');
    expect(SCREEN).toContain('setDetail(section.id)');
    expect(SCREEN).toContain('t.privacy.policySection');
    expect(SCREEN).toContain('lastUpdated');
  });

  it('keeps policy rows to a title, with no subtitle or paragraph in the list', () => {
    const list = SCREEN.slice(
      SCREEN.indexOf('{sections.map'),
      SCREEN.indexOf('</StandardCard>', SCREEN.indexOf('{sections.map')),
    );
    expect(list).not.toContain('subtitle=');
  });

  it('has the usage switch for a signed-in person, and the published policy for everyone', () => {
    expect(SCREEN).toContain("value={usage === 'on'}");
    expect(SCREEN).toContain('setUsageChoice(session.user.id, on)');
    expect(SCREEN).toContain("openLegal('privacy', language)");
  });

  it('says the same in every language: consent, crash reports, claims, what outlives deletion', () => {
    for (const language of ['en', 'ta', 'hi', 'ar'] as const) {
      const p = STRINGS_BY_LANGUAGE[language].privacy;
      expect(p.analyticsBody.split('\n\n')).toHaveLength(4);
      expect(p.analyticsBody).toContain('Sentry');
      expect(p.retentionBody).toContain('12');
      expect(p.deleteStaysBody).toContain('12');
      expect(p.deleteShared).toContain('Waves');
      // The question names the app; one text left in English would name nothing else.
      expect(p.usageAskBody).toContain('Waves Business');
      if (language !== 'en') expect(p.usageAskBody).not.toMatch(/screens|account/);
    }
    const en = STRINGS_BY_LANGUAGE.en.privacy;
    expect(en.storeBody).toContain('expense claim');
    expect(en.storeBody).not.toContain('automatically');
    expect(en.analyticsBody).toContain('Nothing is counted before you agree');
  });

  it('has the new section title in every language', () => {
    for (const language of ['en', 'ta', 'hi', 'ar'] as const) {
      expect(STRINGS_BY_LANGUAGE[language].privacy.dataSection.length).toBeGreaterThan(0);
    }
  });
});
