/** The check of the invite link host that both release workflows run before a build. */

import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it, vi } from 'vitest';

import { linkHostProblems } from '../../../scripts/check-link-host.mjs';

const APPLE = '/.well-known/apple-app-site-association';
const ANDROID = '/.well-known/assetlinks.json';
const ready = { current: 'business.openwaves.ai', intended: 'business.openwaves.ai' };
const app = {
  bundleId: 'app.waves.business',
  teamId: 'TEAM123456',
  androidPackage: 'app.waves.business',
};
const paths = ['/join', '/join/*', '/g', '/g/*'];
const apple = (appId = 'TEAM123456.app.waves.business', open = paths) => ({
  applinks: { details: [{ appIDs: [appId], components: open.map((path) => ({ '/': path })) }] },
});
const android = (name = 'app.waves.business', certificates = ['AA:BB']) => [
  {
    relation: ['delegate_permission/common.handle_all_urls'],
    target: {
      namespace: 'android_app',
      package_name: name,
      sha256_cert_fingerprints: certificates,
    },
  },
];

const check = (changed: Record<string, () => Response> = {}, setting = ready) => {
  const site: Record<string, () => Response> = {
    [APPLE]: () => Response.json(apple()),
    [ANDROID]: () => Response.json(android()),
    '/join': () => new Response('<html></html>'),
    ...changed,
  };
  const get = vi.fn(async (url: string) => site[new URL(url).pathname]!());
  return { get, problems: linkHostProblems(setting, app, get as unknown as typeof fetch) };
};

describe('the link host check of the release workflows', () => {
  it('passes when both files name this app and /join answers', async () => {
    const { get, problems } = check();
    expect(await problems).toEqual([]);
    expect(get.mock.calls.map(([url]) => url)).toEqual([
      `https://business.openwaves.ai${APPLE}`,
      `https://business.openwaves.ai${ANDROID}`,
      'https://business.openwaves.ai/join',
    ]);
  });

  it('stops while the links still go to Waves, without asking the network', async () => {
    const { get, problems } = check({}, { ...ready, current: 'app.wavs.co.in' });
    expect((await problems).join()).toMatch(/current is app\.wavs\.co\.in, not business/);
    expect(get).not.toHaveBeenCalled();
  });

  it('stops on files that answer 200 but are for Waves', async () => {
    const { problems } = check({
      [APPLE]: () => Response.json(apple('TEAM123456.app.waves.mobile')),
      [ANDROID]: () => Response.json(android('app.waves.mobile')),
    });
    const found = await problems;
    expect(found).toHaveLength(2);
    expect(found[0]).toMatch(/does not name TEAM123456\.app\.waves\.business/);
    expect(found[1]).toMatch(/does not name app\.waves\.business/);
  });

  it.each([
    ['no certificate set on the site', ANDROID, () => Response.json([]), /ANDROID_APP_CERT/],
    ['an empty certificate list', ANDROID, () => Response.json(android(undefined, [])), /no cert/],
    ['a short link left out', APPLE, () => Response.json(apple(undefined, ['/join'])), /\/g\/\*/],
    ['a web page in place of the file', APPLE, () => new Response('<html></html>'), /not JSON/],
    ['a redirect', APPLE, () => new Response('', { status: 308 }), /answered 308/],
    ['no join page', '/join', () => new Response('', { status: 404 }), /join answered 404/],
    [
      'no site',
      '/join',
      () => {
        throw new Error('getaddrinfo ENOTFOUND');
      },
      /could not be opened: getaddrinfo/,
    ],
  ])('stops on %s', async (_name, path, answer, expected) => {
    const found = await check({ [path]: answer as () => Response }).problems;
    expect(found).toHaveLength(1);
    expect(found[0]).toMatch(expected);
  });

  it('runs in both workflows, which also look for a Waves address in the built app', () => {
    for (const name of ['android-release', 'ios-build']) {
      const file = readFileSync(join(__dirname, `../../../.github/workflows/${name}.yml`), 'utf8');
      expect(file).toContain('node scripts/check-link-host.mjs');
      expect(file).toMatch(/grep (-n )?'wavs\\\.co\\\.in'/);
    }
  });
});
