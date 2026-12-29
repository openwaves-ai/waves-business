/**
 * Where a build looks for updates, and which it accepts: this app's own server, project and
 * certificate, never those of Waves, and a test build never the updates meant for the public.
 */

import { X509Certificate } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ExpoConfig } from 'expo/config';
import { AndroidConfig, IOSConfig } from 'expo/config-plugins';

import makeConfig from '../app.config';
import linkHost from '../link-host.json';
import identity from '../ota-identity.json';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { previewManifest } = require('../plugins/withSideBySideDebug.js')._internals as {
  previewManifest: (localServer: boolean) => string;
};

const root = join(__dirname, '..');
const text = (path: string) => readFileSync(join(root, path), 'utf8');
const app = (JSON.parse(text('app.json')) as { expo: ExpoConfig }).expo;
const evaluate = (config: ExpoConfig = app) =>
  makeConfig({ config, projectRoot: root } as never).updates;
const channel = () => evaluate()?.requestHeaders?.['expo-channel-name'];

const LOCAL = 'http://localhost:54321/functions/v1/business-ota';

/** A store build that passes every other check. */
function store() {
  vi.stubEnv('WAVES_STORE_BUILD', '1');
  vi.stubEnv('GOOGLE_SERVICES_JSON', join(root, 'app.json'));
  linkHost.current = linkHost.intended;
  linkHost.legal.published = true;
}

const { current } = linkHost;
const { published } = linkHost.legal;
beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  for (const name of ['OTA_CHANNEL', 'EAS_BUILD_PROFILE', 'BUSINESS_OTA_URL', 'BUSINESS_OTA_CERT'])
    vi.stubEnv(name, '');
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  linkHost.current = current;
  linkHost.legal.published = published;
});

describe('the update settings', () => {
  it('are on, signed, and do not hold up the start of the app', () => {
    expect(evaluate()).toEqual({
      url: 'https://ywojpnfyxxltvihqmcni.supabase.co/functions/v1/business-ota',
      fallbackToCacheTimeout: 0,
      requestHeaders: { 'expo-channel-name': 'preview' },
      codeSigningCertificate: './certs/certificate.pem',
      codeSigningMetadata: { keyid: 'main', alg: 'rsa-v1_5-sha256' },
    });
    expect(app.runtimeVersion).toBe('business-1');
    expect(app.extra?.eas).toEqual({ projectId: identity.projectId });
  });

  it.each<[string, Partial<ExpoConfig>]>([
    [
      'updates.url',
      { updates: { ...app.updates, url: identity.url.replace('business-ota', 'ota') } },
    ],
    ['projectId', { extra: { eas: { projectId: 'd6e19674-a70b-4385-a925-1884ba5315d8' } } }],
    ['runtimeVersion', { runtimeVersion: 'native-9' }],
    ['slug', { slug: 'waves' }],
    ['owner', { owner: undefined }],
  ])('stop any build when %s is not the one of this app', (name, change) => {
    expect(() => evaluate({ ...app, ...change })).toThrow(`${name} is`);
  });
});

describe('what Expo writes into the app', () => {
  it('has updates on, this certificate and no wait at the start, on both platforms', async () => {
    const config = makeConfig({ config: app, projectRoot: root } as never);
    const manifest = await AndroidConfig.Updates.setUpdatesConfigAsync(
      root,
      config,
      {
        manifest: { $: {}, application: [{ $: { 'android:name': '.MainApplication' } }] },
      } as never,
      '58.0.25',
    );
    const android = Object.fromEntries(
      manifest.manifest.application![0]!['meta-data']!.map(({ $ }) => [
        $['android:name'].replace('expo.modules.updates.', ''),
        $['android:value'],
      ]),
    );
    expect(android).toMatchObject({
      ENABLED: 'true',
      EXPO_UPDATE_URL: identity.url,
      EXPO_UPDATES_LAUNCH_WAIT_MS: '0',
      EXPO_UPDATES_CHECK_ON_LAUNCH: 'ALWAYS',
    });
    const ios = await IOSConfig.Updates.setUpdatesConfigAsync(root, config, {}, '58.0.25');
    expect(ios).toMatchObject({
      EXUpdatesEnabled: true,
      EXUpdatesURL: identity.url,
      EXUpdatesLaunchWaitMs: 0,
      EXUpdatesRequestHeaders: { 'expo-channel-name': 'preview' },
    });
    const own = new X509Certificate(text('certs/certificate.pem')).fingerprint256;
    for (const pem of [android.CODE_SIGNING_CERTIFICATE, ios.EXUpdatesCodeSigningCertificate])
      expect(new X509Certificate(String(pem)).fingerprint256).toBe(own);
  });
});

describe('the update channel', () => {
  it('is production in a store build only', () => {
    expect(channel()).toBe('preview');
    vi.stubEnv('EAS_BUILD_PROFILE', 'development');
    expect(channel()).toBe('preview');
    store();
    expect(channel()).toBe('production');
    vi.stubEnv('OTA_CHANNEL', 'preview');
    expect(evaluate).toThrow(/must use the production channel/);
  });

  it('can be named by the update workflow, but only one of the two', () => {
    vi.stubEnv('OTA_CHANNEL', 'production');
    expect(channel()).toBe('production');
    vi.stubEnv('OTA_CHANNEL', 'beta');
    expect(evaluate).toThrow(/channel is beta/);
  });

  it('is preview in the Android preview build, whatever the main manifest says', () => {
    for (const local of [true, false]) {
      const manifest = previewManifest(local);
      expect(manifest).toContain('{&quot;expo-channel-name&quot;:&quot;preview&quot;}');
      expect(manifest).toContain('tools:replace="android:value"');
      expect(manifest.includes('usesCleartextTraffic="true"')).toBe(local);
    }
  });
});

describe('an update server on this computer', () => {
  it('can be used by a test build, with a throwaway certificate', () => {
    vi.stubEnv('BUSINESS_OTA_URL', LOCAL);
    expect(evaluate()).toMatchObject({
      url: LOCAL,
      codeSigningCertificate: './certs/certificate.pem',
    });
    vi.stubEnv('BUSINESS_OTA_CERT', join(root, '..', 'try', 'cert.pem'));
    expect(evaluate()?.codeSigningCertificate?.replaceAll('\\', '/')).toBe('../try/cert.pem');
  });

  it('is never used by a store build', () => {
    store();
    expect(evaluate).not.toThrow();
    vi.stubEnv('BUSINESS_OTA_URL', LOCAL);
    expect(evaluate).toThrow(/must not use BUSINESS_OTA_URL/);
  });

  it.each([
    'https://ywojpnfyxxltvihqmcni.supabase.co/functions/v1/ota',
    'http://localhost:54321/functions/v1/ota',
    'http://updates.example.com:80/functions/v1/business-ota',
  ])('is nowhere else: %s', (url) => {
    vi.stubEnv('BUSINESS_OTA_URL', url);
    expect(evaluate).toThrow(/not the business-ota function on this computer/);
  });

  it('is needed for another certificate', () => {
    vi.stubEnv('BUSINESS_OTA_CERT', 'cert.pem');
    expect(evaluate).toThrow(/BUSINESS_OTA_CERT is set without/);
  });
});

describe('the update certificate', () => {
  const certificate = new X509Certificate(text('certs/certificate.pem'));

  it('is not the one of Waves, whose key would then sign for this app', () => {
    // Also read here, so that emptying the setting cannot switch the check off.
    const waves =
      '45:CF:96:C5:44:42:5B:48:92:73:1B:AC:70:3F:62:6C:F6:AD:FA:1A:9B:8E:6D:72:04:F5:18:C8:74:70:E8:39';
    expect(identity.wavesCertificateSha256).toBe(waves);
    expect(certificate.fingerprint256).not.toBe(waves);
    expect(certificate.subject).toBe('CN=Waves Business');
  });

  it('is for signing code, for years to come', () => {
    expect(certificate.keyUsage).toEqual(['1.3.6.1.5.5.7.3.3']);
    expect(Date.parse(certificate.validTo)).toBeGreaterThan(Date.parse('2036-01-01'));
  });

  it('has no private key beside it', () => {
    expect(text('certs/certificate.pem')).not.toContain('PRIVATE');
    expect(existsSync(join(root, 'certs/private-key.pem'))).toBe(false);
  });
});
