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
  vi.stubEnv('EAS_BUILD', '');
  vi.stubEnv('EAS_BUILD_PROFILE', '');
  for (const [k, v] of Object.entries(env)) vi.stubEnv(k, v);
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
      const preview = await evaluate({ EAS_BUILD: 'true', EAS_BUILD_PROFILE: 'preview' });
      expect(preview.android?.googleServicesFile).toBeUndefined();
    });

    it('stops an Android store build', async () => {
      const store = { EAS_BUILD: 'true', EAS_BUILD_PROFILE: 'production' };
      await expect(evaluate({ ...store, EAS_BUILD_PLATFORM: 'android' })).rejects.toThrow(
        'google-services.json is missing',
      );
    });

    it('uses the file the EAS secret points at', async () => {
      const path = join(__dirname, '..', 'app.json');
      const config = await evaluate({ GOOGLE_SERVICES_JSON: path });
      expect(config.android?.googleServicesFile).toBe(path);
    });
  },
);
