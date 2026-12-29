import { afterEach, expect, it, vi } from 'vitest';

import nextConfig from '../next.config';
import { isUnreported, isUnreportedPath } from '../src/lib/sentryPrivacy';
import { maskAddress, readUnsubscribeLink, unsubscribe } from '../src/lib/unsubscribe';

const SIG = 'a1'.repeat(32);
const link = { address: 'grace+work@example.com', sig: SIG };
const answer = (status: number) =>
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response('{}', { status })),
  );

afterEach(() => vi.unstubAllGlobals());

it('reads a whole link and refuses a cut one', () => {
  expect(readUnsubscribeLink(`?${new URLSearchParams(link)}`)).toEqual(link);
  for (const bad of [
    '',
    '?address=grace@example.com',
    `?sig=${SIG}`,
    `?address=grace&sig=${SIG}`,
    `?address=grace@example.com&sig=${SIG.slice(0, 40)}`,
  ])
    expect(readUnsubscribeLink(bad), bad).toBeNull();
});

it('masks the address', () => {
  expect(maskAddress('grace@example.com')).toBe('g•••@example.com');
  expect(maskAddress('g@example.com')).toBe('•••@example.com');
});

it('posts a form that needs no preflight, with no session and no referrer', async () => {
  answer(200);
  expect(await unsubscribe(link, 'https://db.example.test')).toBe('done');
  const [url, init] = vi.mocked(fetch).mock.calls[0]!;
  expect(url).toBe('https://db.example.test/functions/v1/email-unsubscribe');
  expect(String(init?.body)).toBe(`address=grace%2Bwork%40example.com&sig=${SIG}`);
  expect(init?.headers).toBeUndefined();
  expect(init).toMatchObject({
    method: 'POST',
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
  });
});

it('tells a bad link from a failure worth another try', async () => {
  answer(400);
  expect(await unsubscribe(link, 'https://db.example.test')).toBe('invalid');
  answer(500);
  expect(await unsubscribe(link, 'https://db.example.test')).toBe('failed');
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('offline')));
  expect(await unsubscribe(link, 'https://db.example.test')).toBe('failed');
});

it('is left out of error reports, search and referrers', async () => {
  expect(isUnreportedPath('/unsubscribe')).toBe(true);
  expect(isUnreportedPath('/join')).toBe(false);
  expect(isUnreported({ contexts: { nextjs: { request_path: '/unsubscribe?address=x' } } })).toBe(
    true,
  );
  expect(isUnreported({ transaction: 'GET /join' })).toBe(false);
  const rules = (await nextConfig.headers!()).filter((r) => r.source === '/unsubscribe');
  expect(rules[0]!.headers).toEqual(
    expect.arrayContaining([
      { key: 'Referrer-Policy', value: 'no-referrer' },
      { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
    ]),
  );
});
