/**
 * What a store build refuses or claims: no ads, one link host, a privacy
 * manifest, and permission texts that name this app in every language.
 */

import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ExpoConfig } from 'expo/config';

import makeConfig from '../app.config';
import linkHost from '../link-host.json';

const read = (path: string) => JSON.parse(readFileSync(join(__dirname, '..', path), 'utf8'));
const appJson = read('app.json') as { expo: ExpoConfig };
const evaluate = () => makeConfig({ config: appJson.expo, projectRoot: '.' } as never);

const { current } = linkHost;
const { published } = linkHost.legal;
afterEach(() => {
  vi.unstubAllEnvs();
  linkHost.current = current;
  linkHost.legal.published = published;
});

describe('the policy and deletion pages in a store build', () => {
  it('stop the build until they are published, and no other build', () => {
    linkHost.legal.published = false;
    expect(evaluate).not.toThrow();
    vi.stubEnv('WAVES_STORE_BUILD', '1');
    vi.stubEnv('GOOGLE_SERVICES_JSON', join(__dirname, '../app.json'));
    expect(evaluate).toThrow(/privacy policy and deletion pages are not published/);
  });
});

describe('ads in a store build', () => {
  const PLUGIN = 'react-native-google-mobile-ads';
  const withAds = (options: Record<string, string>) =>
    makeConfig({
      config: { ...appJson.expo, plugins: [...(appJson.expo.plugins ?? []), [PLUGIN, options]] },
      projectRoot: '.',
    } as never);

  it('lets the app through as it is: no ad SDK', () => {
    linkHost.legal.published = true;
    linkHost.current = linkHost.intended;
    vi.stubEnv('WAVES_STORE_BUILD', '1');
    // Any file that exists: a store build may also refuse a missing Firebase file.
    vi.stubEnv('GOOGLE_SERVICES_JSON', join(__dirname, '../app.json'));
    expect(evaluate).not.toThrow();
  });

  it('stops when an ad plugin comes back, on either store switch', () => {
    vi.stubEnv('WAVES_STORE_BUILD', '1');
    expect(() => withAds({ androidAppId: 'ca-app-pub-1111111111111111~1' })).toThrow(PLUGIN);
    vi.unstubAllEnvs();
    vi.stubEnv('EAS_BUILD_PROFILE', 'production');
    expect(() => withAds({})).toThrow(PLUGIN);
  });

  it('stops on a Google test ad id and on leftover ad settings', () => {
    vi.stubEnv('WAVES_STORE_BUILD', '1');
    expect(() => withAds({ androidAppId: 'ca-app-pub-3940256099942544~3347511713' })).toThrow(
      /a Google test ad id/,
    );
    vi.stubEnv('EXPO_PUBLIC_ADMOB_BANNER_IOS', 'ca-app-pub-1111111111111111/2');
    expect(evaluate).toThrow(/EXPO_PUBLIC_ADMOB_BANNER_IOS/);
  });

  it('leaves every other build alone', () => {
    vi.stubEnv('EAS_BUILD_PROFILE', 'preview');
    expect(() => withAds({})).not.toThrow();
  });

  it('claims no advertising data and asks Android for no advertising id', () => {
    expect(JSON.stringify(appJson)).not.toMatch(/Advertising|skadnetwork|ca-app-pub/i);
    expect(evaluate().android?.blockedPermissions).toContain(
      'com.google.android.gms.permission.AD_ID',
    );
  });
});

describe('text messages and calls in a store build', () => {
  const withPermission = (name: string) =>
    makeConfig({
      config: {
        ...appJson.expo,
        android: {
          ...appJson.expo.android,
          permissions: [...(appJson.expo.android?.permissions ?? []), name],
        },
      },
      projectRoot: '.',
    } as never);

  it.each(['android.permission.READ_SMS', 'RECEIVE_SMS', 'android.permission.READ_CALL_LOG'])(
    'stops on %s',
    (name) => {
      vi.stubEnv('WAVES_STORE_BUILD', '1');
      expect(() => withPermission(name)).toThrow(name);
    },
  );

  it('has nothing in the app that could ask', () => {
    expect(JSON.stringify([appJson, read('package.json')])).not.toMatch(/sms/i);
  });
});

describe('the link host', () => {
  const claimed = (config: ExpoConfig) => ({
    ios: config.ios?.associatedDomains,
    android: [
      ...new Set(
        (config.android?.intentFilters ?? []).flatMap((f) =>
          (f.data as { host?: string }[]).map((d) => d.host),
        ),
      ),
    ],
  });

  it('is the current one in link-host.json, on both platforms', () => {
    expect(claimed(evaluate())).toEqual({
      ios: [`applinks:${linkHost.current}`],
      android: [linkHost.current],
    });
  });

  it('follows EXPO_PUBLIC_WEB_URL, which also builds the links', () => {
    vi.stubEnv('EXPO_PUBLIC_WEB_URL', `https://${linkHost.intended}`);
    expect(claimed(evaluate())).toEqual({
      ios: ['applinks:business.openwaves.ai'],
      android: ['business.openwaves.ai'],
    });
  });

  it('leaves no Waves address in the app after the switch', () => {
    linkHost.current = linkHost.intended;
    const config = evaluate();
    expect(claimed(config)).toEqual({
      ios: [`applinks:${linkHost.intended}`],
      android: [linkHost.intended],
    });
    expect(JSON.stringify(config)).not.toContain('wavs.co.in');
  });
});

describe('the link host in a store build', () => {
  const store = (ready = true) => {
    linkHost.legal.published = true;
    linkHost.current = ready ? linkHost.intended : 'app.wavs.co.in';
    vi.stubEnv('GOOGLE_SERVICES_JSON', join(__dirname, '../app.json'));
    vi.stubEnv('WAVES_STORE_BUILD', '1');
  };

  it('stops the build until the links have moved, and says what to do', () => {
    store(false);
    expect(evaluate).toThrow(/Put business\.openwaves\.ai online, then set current .*link-host/);
    // Pointing one build at the new host is for testing, not a way round.
    vi.stubEnv('EXPO_PUBLIC_WEB_URL', 'https://business.openwaves.ai');
    expect(evaluate).toThrow(/set current/);
    vi.stubEnv('WAVES_STORE_BUILD', '');
    expect(evaluate).not.toThrow();
  });

  it('lets the build through once they have', () => {
    store();
    expect(evaluate).not.toThrow();
    vi.stubEnv('EXPO_PUBLIC_EXTRA_LINK_HOSTS', 'links.example.com');
    expect(evaluate).not.toThrow();
  });

  it.each([
    ['EXPO_PUBLIC_WEB_URL', 'https://app.wavs.co.in'],
    ['EXPO_PUBLIC_EXTRA_LINK_HOSTS', 'links.example.com, app.wavs.co.in'],
  ])('stops when %s still names Waves', (name, value) => {
    store();
    vi.stubEnv(name, value);
    expect(evaluate).toThrow(/would claim the links of .*app\.wavs\.co\.in/);
  });
});

describe('permission texts', () => {
  const texts: Record<string, string> = {};
  for (const plugin of appJson.expo.plugins ?? []) {
    if (!Array.isArray(plugin)) continue;
    const walk = (value: unknown, key: string): void => {
      if (typeof value === 'string' && /permission|usageDescription/i.test(key)) {
        texts[`${plugin[0]}.${key}`] = value;
      } else if (value && typeof value === 'object') {
        for (const [k, v] of Object.entries(value)) walk(v, k);
      }
    };
    walk(plugin[1], '');
  }

  it('name Waves Business and never speak of splitting bills or AI reading photos', () => {
    expect(Object.keys(texts).length).toBeGreaterThan(8);
    for (const text of Object.values(texts)) {
      expect(text).toMatch(/^Waves Business /);
      expect(text).not.toMatch(/split|group|friend|\bAI\b/i);
    }
  });

  it('are translated for every language the app speaks', () => {
    const keys = (lang: string) => Object.entries(read(`locales/${lang}.json`).ios);
    for (const lang of ['hi', 'ta', 'ar']) {
      expect(appJson.expo.locales?.[lang]).toBe(`./locales/${lang}.json`);
      expect(keys(lang).map(([k]) => k)).toEqual(keys('hi').map(([k]) => k));
      for (const [, text] of keys(lang)) expect(text).toContain('Waves Business');
    }
    expect(keys('hi')).toHaveLength(7);
  });
});

describe('iOS privacy manifest', () => {
  const manifest = appJson.expo.ios?.privacyManifests;

  it('declares the four required-reason API groups the linked code uses', () => {
    expect(
      manifest?.NSPrivacyAccessedAPITypes?.map((t) =>
        t.NSPrivacyAccessedAPIType.replace('NSPrivacyAccessedAPICategory', ''),
      ),
    ).toEqual(['FileTimestamp', 'UserDefaults', 'SystemBootTime', 'DiskSpace']);
  });

  it('declares no tracking, matching the absence of a tracking prompt', () => {
    expect(manifest?.NSPrivacyTracking).toBe(false);
    for (const type of manifest?.NSPrivacyCollectedDataTypes ?? []) {
      expect(type.NSPrivacyCollectedDataTypeTracking).toBe(false);
    }
  });
});
