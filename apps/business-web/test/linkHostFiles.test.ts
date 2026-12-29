/** What this site serves passes the check the app's release workflows run on the link host. */

import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, expect, it, vi } from 'vitest';

import { linkHostProblems } from '../../../scripts/check-link-host.mjs';
import { GET as apple } from '../src/app/.well-known/apple-app-site-association/route';
import { GET as android } from '../src/app/.well-known/assetlinks.json/route';

const { expo } = JSON.parse(readFileSync(join(__dirname, '../../business/app.json'), 'utf8'));
const host = { current: 'business.openwaves.ai', intended: 'business.openwaves.ai' };
const app = {
  bundleId: expo.ios.bundleIdentifier,
  teamId: expo.ios.appleTeamId,
  androidPackage: expo.android.package,
};
const get = (async (url: string) =>
  url.endsWith('/join')
    ? new Response('')
    : url.endsWith('/assetlinks.json')
      ? android()
      : apple()) as typeof fetch;

afterEach(() => vi.unstubAllEnvs());

it('passes with the Android certificate set, and says what is missing without it', async () => {
  vi.stubEnv('ANDROID_APP_CERT_SHA256', Array(32).fill('AB').join(':'));
  expect(await linkHostProblems(host, app, get)).toEqual([]);
  vi.stubEnv('ANDROID_APP_CERT_SHA256', '');
  expect((await linkHostProblems(host, app, get)).join()).toMatch(/ANDROID_APP_CERT_SHA256/);
});
