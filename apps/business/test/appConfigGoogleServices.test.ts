/** No `google-services.json`: a dev build is warned and carries on, a store build stops. */

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ExpoConfig } from 'expo/config';

const appJson = JSON.parse(readFileSync(join(__dirname, '..', 'app.json'), 'utf8')) as {
  expo: ExpoConfig;
};

async function evaluate(env: Record<string, string>) {
  vi.resetModules();
  vi.stubEnv('GOOGLE_SERVICES_JSON', '');
  vi.stubEnv('GOOGLE_SERVICES_INFO_PLIST', '');
  vi.stubEnv('EAS_BUILD_PROFILE', '');
  vi.stubEnv('EAS_BUILD_PLATFORM', '');
  vi.stubEnv('WAVES_STORE_BUILD', '');
  for (const [k, v] of Object.entries(env)) vi.stubEnv(k, v);
  // Other guards' business: here the policy pages and the link host are ready.
  const { default: linkHost } = await import('../link-host.json');
  linkHost.legal.published = true;
  linkHost.current = linkHost.intended;
  const { default: makeConfig } = await import('../app.config');
  return makeConfig({ config: appJson.expo, projectRoot: '.' } as never);
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

// A developer who has the real file cannot see the "missing" path.
describe.skipIf(existsSync(join(__dirname, '..', 'google-services.json')))(
  'google-services.json missing',
  () => {
    it('warns and leaves the key out of a local or preview build', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
      const local = await evaluate({});
      expect(local.android?.googleServicesFile).toBeUndefined();
      expect(local.android?.package).toBe(appJson.expo.android?.package);
      expect(warn.mock.calls.flat().join(' ')).toContain('google-services.json was not found');
      const preview = await evaluate({ EAS_BUILD_PROFILE: 'preview' });
      expect(preview.android?.googleServicesFile).toBeUndefined();
    });

    it('stops an Android store build, on either store switch', async () => {
      const missing = 'google-services.json is missing';
      await expect(evaluate({ WAVES_STORE_BUILD: '1' })).rejects.toThrow(missing);
      await expect(
        evaluate({ EAS_BUILD_PROFILE: 'production', EAS_BUILD_PLATFORM: 'android' }),
      ).rejects.toThrow(missing);
    });

    it('lets an iOS store build through', async () => {
      vi.spyOn(console, 'warn').mockImplementation(() => undefined);
      const plist = join(__dirname, '..', 'app.json'); // any file that exists
      const workflow = { WAVES_STORE_BUILD: '1', GOOGLE_SERVICES_INFO_PLIST: plist };
      await expect(evaluate(workflow)).resolves.toBeTruthy();
      const eas = { EAS_BUILD_PROFILE: 'production', EAS_BUILD_PLATFORM: 'ios' };
      await expect(evaluate(eas)).resolves.toBeTruthy();
    });

    it('uses the file the EAS secret points at', async () => {
      const path = join(__dirname, '..', 'app.json');
      const config = await evaluate({ GOOGLE_SERVICES_JSON: path });
      expect(config.android?.googleServicesFile).toBe(path);
    });
  },
);
