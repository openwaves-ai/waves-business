/**
 * Waves Business has no guests (owner decision, 2026-12-29).
 *
 * Neither door may offer a way in without an account: not the welcome screen,
 * not the sign-in and sign-up sheet, in any language, whatever the server's
 * flags say. The offer used to be drawn unless a server flag switched it off,
 * so the flag is switched on here and must change nothing.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it, vi } from 'vitest';

import WelcomeScreen from '@/app/welcome';
import { AuthFlow } from '@/components/AuthFlow';
import { LanguageContext, stringsFor, type Language } from '@/i18n';
import { html } from './render';

vi.mock('@/lib/auth', () => ({
  useAuth: () => ({
    withPassword: vi.fn(),
    withGoogle: vi.fn(),
    withApple: vi.fn(),
    sendEmailOtp: vi.fn(),
    verifyEmailOtp: vi.fn(),
    // What an older auth layer offered: a door must not pick it up again.
    isGuest: false,
    continueAsGuest: vi.fn(),
  }),
}));
vi.mock('@/lib/backend', () => ({ backend: { auth: {}, from: vi.fn(), rpc: vi.fn() } }));
vi.mock('@tanstack/react-query', async (original) => ({
  ...(await original<object>()),
  useQuery: () => ({
    data: [{ key: 'guest_signin', enabled: true, rolloutPercent: 100, variants: ['control'] }],
    isSuccess: true,
  }),
}));
vi.mock('@/lib/phoneAuth', () => ({ phoneSignInAvailable: () => true }));

/** "Guest", "skip" and "without an account", as each language would write them. */
const OFFER: Record<Language, RegExp> = {
  en: /guest|skip|without (an )?account/i,
  hi: /मेहमान|अतिथि|छोड़ें|बिना खाते/,
  ta: /விருந்தின|தவிர்|கணக்கு இல்லாமல்/,
  ar: /ضيف|تخط|بدون حساب/,
};
const LANGUAGES = Object.keys(OFFER) as Language[];

describe.each(LANGUAGES)('the doors in %s', (language) => {
  const draw = (door: React.ReactElement) =>
    html(
      <LanguageContext.Provider value={{ language, locale: language }}>
        {door}
      </LanguageContext.Provider>,
    );

  it.each([
    ['welcome', <WelcomeScreen key="w" />, 'doorTitle'],
    ['sign in', <AuthFlow key="l" flow="login" />, 'welcomeBack'],
    ['sign up', <AuthFlow key="s" flow="signup" />, 'createAccount'],
  ] as const)('%s offers no guest way in', (_name, door, titleKey) => {
    const out = draw(door);
    // The right screen, in the right language, before saying what it lacks.
    expect(out).toContain(stringsFor(language).signIn[titleKey]);
    expect(out).not.toMatch(OFFER[language]);
    expect(out).not.toMatch(/welcome-skip|auth-guest/);
  });
});

describe('the app', () => {
  const root = join(__dirname, '../../src');
  const files = (dir: string): string[] =>
    readdirSync(dir).flatMap((name) => {
      const path = join(dir, name);
      return statSync(path).isDirectory() ? files(path) : /\.tsx?$/.test(name) ? [path] : [];
    });

  it('has no code that starts an anonymous session, and no flag that brings the offer back', () => {
    const found = files(root).filter((path) =>
      /signInAnonymously|continueAsGuest|guest_signin|continueGuest/.test(
        readFileSync(path, 'utf8'),
      ),
    );
    expect(found).toEqual([]);
  });
});
