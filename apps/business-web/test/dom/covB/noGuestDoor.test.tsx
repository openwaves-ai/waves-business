// @vitest-environment happy-dom
/**
 * Waves Business has no guests (owner decision, 2026-12-29): the web's door
 * offers no way in without an account, in any language or mode.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

import { cleanup, render } from '@testing-library/react';
import { beforeAll, describe, expect, it, vi } from 'vitest';

import { installDom } from '../harness';

beforeAll(async () => {
  await installDom();
  vi.doMock('@/lib/auth', () => ({
    useAuth: () => ({ session: null, profileId: null, loading: false }),
    useAccount: () => ({ userName: 'You', avatarUrl: null }),
  }));
});

const OFFER = {
  en: /guest|skip|without (an )?account/i,
  hi: /मेहमान|अतिथि|बिना खाते/,
  ta: /விருந்தின|கணக்கு இல்லாமல்/,
  ar: /ضيف|بدون حساب/,
} as const;

describe('the sign-in door', () => {
  it.each(Object.keys(OFFER) as (keyof typeof OFFER)[])('offers no guest in %s', async (code) => {
    const { SignIn } = await import('../../../src/components/SignIn');
    const { StringsProvider } = await import('../../../src/i18n-context');
    const { stringsFor, LANGUAGES } = await import('../../../src/i18n');
    const language = LANGUAGES.find((one) => one === code)!;
    for (const mode of ['sign_in', 'sign_up'] as const) {
      render(
        <StringsProvider language={language} locale={code}>
          <SignIn initialMode={mode} />
        </StringsProvider>,
      );
      const text = document.body.textContent ?? '';
      // The line at the foot is about an invite link, which needs an account too.
      expect(text).toContain(stringsFor(language).dash.orInvite);
      expect(text).not.toMatch(OFFER[code]);
      cleanup();
    }
  });

  it('has no code that starts an anonymous session', () => {
    const files = (dir: string): string[] =>
      readdirSync(dir).flatMap((name) => {
        const path = join(dir, name);
        return statSync(path).isDirectory() ? files(path) : /\.tsx?$/.test(name) ? [path] : [];
      });
    const found = files(join(process.cwd(), 'src')).filter((path) =>
      /signInAnonymously|signInAsGuest|GuestBanner|isGuest/.test(readFileSync(path, 'utf8')),
    );
    expect(found).toEqual([]);
  });
});
