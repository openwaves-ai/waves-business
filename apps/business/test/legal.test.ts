import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it, vi } from 'vitest';

import linkHost from '../link-host.json';
import { legalUrl } from '../src/lib/legal';
import { legalPageProblems } from '../../../scripts/check-legal-pages.mjs';

// Hoisted above the import by vitest.

vi.mock('expo-web-browser', () => ({ openBrowserAsync: vi.fn() }));
vi.mock('../src/lib/observability', () => ({ reportHandled: vi.fn() }));

const { published } = linkHost.legal;
afterEach(() => {
  linkHost.legal.published = published;
});

describe('legalUrl', () => {
  it('points at the site page in the app language', () => {
    expect(legalUrl('terms', 'en')).toBe('https://openwaves.ai/en/terms');
    linkHost.legal.published = true;
    expect(legalUrl('terms', 'hi')).toBe('https://openwaves.ai/hi/terms');
    expect(legalUrl('privacy', 'ar')).toBe('https://openwaves.ai/ar/business/privacy');
    expect(legalUrl('deletion', 'ta')).toBe('https://openwaves.ai/ta/business/delete-account');
  });

  it('opens the live Waves pages until the Waves Business ones are published', () => {
    linkHost.legal.published = false;
    expect(legalUrl('privacy', 'ar')).toBe('https://openwaves.ai/ar/privacy');
    expect(legalUrl('deletion', 'en')).toBe('https://openwaves.ai/en/delete-account');
  });

  it('falls back to English for a language the site does not publish', () => {
    expect(legalUrl('terms', 'fr')).toBe('https://openwaves.ai/en/terms');
  });
});

describe('the page check of the release workflows', () => {
  const legal = {
    published: true,
    privacy: 'business/privacy',
    deletion: 'business/delete-account',
  };
  const check = (answer: (url: string) => Response, setting = legal) =>
    legalPageProblems(setting, 'https://openwaves.ai', (async (url: string) =>
      answer(url)) as typeof fetch);
  const page = () => new Response('<h1>Waves Business privacy policy</h1>');

  it('opens both pages in four languages', async () => {
    const seen: string[] = [];
    const problems = await check((url) => {
      seen.push(url);
      return page();
    });
    expect(problems).toEqual([]);
    expect(seen).toHaveLength(8);
    expect(seen).toContain('https://openwaves.ai/ta/business/delete-account');
  });

  it('stops on a missing page, a redirect, and a page about Waves only', async () => {
    const problems = await check((url) => {
      if (url.includes('/en/business/privacy')) return new Response('', { status: 404 });
      if (url.includes('/hi/business/privacy')) return new Response('', { status: 308 });
      if (url.includes('/ar/business/privacy')) return new Response('Waves privacy policy');
      return page();
    });
    expect(problems).toHaveLength(3);
    expect(problems.join()).toMatch(/404.*308.*does not name Waves Business/);
  });

  it('stops while the pages are not published, without asking the network', async () => {
    const get = vi.fn(page);
    expect(await check(get, { ...legal, published: false })).toHaveLength(1);
    expect(get).not.toHaveBeenCalled();
  });

  it('runs in both release workflows', () => {
    for (const name of ['android-release', 'ios-build']) {
      const file = join(__dirname, `../../../.github/workflows/${name}.yml`);
      expect(readFileSync(file, 'utf8')).toContain('node scripts/check-legal-pages.mjs');
    }
  });
});
