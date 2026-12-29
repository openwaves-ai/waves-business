/**
 * `app.json` stays the app's description of itself. This file adds the two
 * things that cannot be written down statically, both for the same reason:
 * they name an account that belongs to whoever is building, not to this
 * repository, and hard-coding a placeholder would break `expo prebuild` for
 * anybody who cloned this without one.
 *
 * **Sentry.** Its config plugin uploads source maps during the native build,
 * which is the difference between a stack trace and a column number in a
 * minified bundle. To do that it needs an organisation and a project, so the
 * plugin is added only when the build is actually configured to talk to
 * Sentry. Reporting itself is a separate switch (`EXPO_PUBLIC_SENTRY_DSN`): a
 * build can report crashes without uploading source maps, and reads them
 * minified.
 *
 * **FCM.** Android push goes Waves → Expo → FCM → the phone, and FCM will not
 * issue this app a token unless the binary was built with the Firebase
 * project's `google-services.json` in it. Setting `android.googleServicesFile`
 * is what puts it there. The file is not checked in — this repo is public, and
 * it names a Firebase project only one person should be able to point builds
 * at — so the path is resolved at config time from whichever exists:
 *
 *   1. `GOOGLE_SERVICES_JSON` — the absolute path of a file kept elsewhere.
 *   2. `apps/business/google-services.json` — a local copy on a development machine,
 *      or the one the release workflow writes from a GitHub secret.
 *
 * And when neither exists, the key is left off entirely (`app.json` names the file,
 * so it is taken out here), with a warning. A store build is the exception: it stops
 * with an error, because an app shipped without push cannot be fixed by an update.
 * A `googleServicesFile` pointing at a file that is not there fails the build outright, which would
 * mean nobody could build this app until they had a Firebase account. Without
 * the key the app builds and runs; the only thing that does not work is
 * registering for push, and `lib/push.ts` says so in words rather than
 * throwing.
 *
 * Setting the credentials up is a console job — see docs/release.md, "Push notifications".
 */

import { existsSync, readFileSync } from 'node:fs';
import { relative, resolve } from 'node:path';

import type { ConfigContext, ExpoConfig } from 'expo/config';

import linkHostSetting from './link-host.json';
import ota from './ota-identity.json';

/** The FCM config for this build, or nothing if this build has none. */
function googleServicesFile(): string | undefined {
  const elsewhere = process.env.GOOGLE_SERVICES_JSON;
  if (elsewhere && existsSync(elsewhere)) return elsewhere;

  const local = resolve(__dirname, 'google-services.json');
  return existsSync(local) ? local : undefined;
}

let warnedNoServices = false;

/**
 * No `google-services.json`: an Android store build stops here, anything else is told
 * once what will not work and carries on.
 */
function reportMissingGoogleServices(): void {
  // An iOS store build has no use for the Android file. EAS names the platform; the iOS
  // workflow does not, but it always writes the plist, which the Android one never does.
  const platform = process.env.EAS_BUILD_PLATFORM;
  const ios = platform ? platform === 'ios' : googleServicesPlist() !== undefined;
  if (isStoreBuild() && !ios)
    throw new Error(
      'google-services.json is missing, so this store build would ship without push notifications. ' +
        'Put it in apps/business/, or set GOOGLE_SERVICES_JSON to its path, and build again.',
    );
  if (warnedNoServices) return;
  warnedNoServices = true;
  console.warn(
    'google-services.json was not found: the app builds and runs, but Android push notifications will not work. ' +
      'Put the file in apps/business/, or set GOOGLE_SERVICES_JSON to its path.',
  );
}

/**
 * The same file for the other half of the app: iOS wants a plist, and it is
 * not optional there the way it is on Android.
 *
 * `@react-native-firebase/app`'s iOS mod *throws* when `ios.googleServicesFile`
 * is unset — "Path to GoogleService-Info.plist is not defined" — so an iOS
 * build had no way to succeed while only the Android half of this was wired,
 * whatever it had in its secrets. Resolved exactly like the Android one: a path
 * from the environment first, the file in this folder second, nothing if this
 * machine has neither.
 */
function googleServicesPlist(): string | undefined {
  const elsewhere = process.env.GOOGLE_SERVICES_INFO_PLIST;
  if (elsewhere && existsSync(elsewhere)) return elsewhere;

  const local = resolve(__dirname, 'GoogleService-Info.plist');
  return existsSync(local) ? local : undefined;
}

/**
 * The native Google Maps SDK key for a platform, or nothing when unset.
 *
 * `react-native-maps` with the Google provider needs an API key baked into the
 * native manifest (Android) / Info.plist (iOS) — this is Google's sanctioned
 * path for a mobile Maps key and MUST be locked down in the Cloud Console before
 * release (Android package + SHA-1, iOS bundle id; and the Maps SDK APIs only).
 * The key is not committed — this repo is public — so it is read at config time,
 * a platform-specific var winning over the shared one. With none set the app
 * still builds, but on Android the Maps SDK throws the moment a Google map
 * mounts ("API key not found") and the app dies with it — a release build
 * must have one.
 */
function googleMapsKey(platform: 'android' | 'ios'): string | undefined {
  const perPlatform =
    platform === 'android' ? process.env.GOOGLE_MAPS_ANDROID_KEY : process.env.GOOGLE_MAPS_IOS_KEY;
  return perPlatform || process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY || undefined;
}

/**
 * The Google sign-in plugin, for iOS builds that have a client id.
 *
 * Two features ride on it — logging in (`lib/nativeIdentity.ts`) and linking
 * Drive for backup (`lib/cloud/nativeGoogle.ts`) — and they share one client
 * id because Google allows exactly one iOS client per bundle id. Either name
 * therefore configures both; the neutral one wins so a build that offers
 * sign-in without backup need not set something called `..._DRIVE_...`.
 *
 * Android needs nothing here: the native module autolinks, and Google matches
 * the app by package name and signing certificate rather than by anything
 * written into the binary. iOS is matched by bundle id instead, and its SDK
 * takes the consent result back through a URL scheme derived from the client
 * id — `123-abc.apps.googleusercontent.com` becomes
 * `com.googleusercontent.apps.123-abc` — which has to be in the Info.plist
 * before the app is built.
 *
 * The plugin is added only when that id is set, because its own validation
 * throws without one, and an unconfigured clone must still be able to prebuild.
 */
function googleSignInPlugin(): [string, { iosUrlScheme: string }] | undefined {
  const iosClientId =
    process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID_IOS ||
    process.env.EXPO_PUBLIC_GOOGLE_DRIVE_CLIENT_ID_IOS;
  if (!iosClientId) return undefined;
  const bare = iosClientId.replace(/\.apps\.googleusercontent\.com$/, '');
  return [
    '@react-native-google-signin/google-signin',
    { iosUrlScheme: `com.googleusercontent.apps.${bare}` },
  ];
}

/**
 * The commit this binary was built from, short form, or null.
 *
 * Two builds of the same version are indistinguishable on a phone — same name,
 * same version, same `versionCode` if nobody thought to bump it — so "is the
 * fix in the build I am holding?" had no answer except to try to reproduce the
 * bug and guess from the result. That is a bad way to find out, and it cost a
 * round of "it is still broken" on a build that did not contain the fix.
 *
 * Read from git at config time, which is where the answer is: `EAS_BUILD_GIT_COMMIT_HASH`
 * on EAS, `git rev-parse` on a development machine, and nothing at all in a
 * tarball with no git directory — in which case the stamp simply shows the
 * version, exactly as before.
 */
function commit(): string | null {
  const fromEas = process.env.EAS_BUILD_GIT_COMMIT_HASH;
  if (fromEas) return fromEas.slice(0, 7);
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { execFileSync } = require('node:child_process') as typeof import('node:child_process');
    const hash = execFileSync('git', ['rev-parse', '--short=7', 'HEAD'], {
      cwd: __dirname,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    return hash.trim() || null;
  } catch {
    return null;
  }
}

/** A build meant for a store: the release workflows, or an EAS production profile if one is ever used. */
function isStoreBuild(): boolean {
  return process.env.EAS_BUILD_PROFILE === 'production' || process.env.WAVES_STORE_BUILD === '1';
}

/** Packages that show ads or read the advertising id. Business ships none of them. */
const AD_PACKAGE =
  /admob|google-mobile-ads|applovin|unity-ads|ironsource|tracking-transparency|fbads/i;

/** Google's AdMob publisher id for test ads; it must never reach a store. */
const ADMOB_TEST_PUBLISHER = 'ca-app-pub-3940256099942544';

/**
 * Stop a store build that carries ads again.
 *
 * The owner decided Business has no ads, and the store listings, the Play Data
 * safety form and the App Store privacy answers all say so. An ad SDK that came
 * back with a dependency or a merge would make those false, so the config refuses
 * to evaluate for a store build. See docs/release.md.
 */
function assertNoAds(config: ExpoConfig): void {
  if (!isStoreBuild()) return;
  const manifest = JSON.parse(readFileSync(resolve(__dirname, 'package.json'), 'utf8')) as {
    dependencies?: Record<string, string>;
  };
  const plugins = (config.plugins ?? []).map((p) => String(Array.isArray(p) ? p[0] : p));
  const found = [...Object.keys(manifest.dependencies ?? {}), ...plugins].filter((name) =>
    AD_PACKAGE.test(name),
  );
  if (JSON.stringify(config).includes(ADMOB_TEST_PUBLISHER)) found.push('a Google test ad id');
  for (const [name, value] of Object.entries(process.env)) {
    if (/ADMOB/.test(name) && value) found.push(name);
  }
  if (found.length > 0) {
    throw new Error(
      `Store build stopped: Waves Business has no ads, but this build has ${[...new Set(found)].join(', ')}. ` +
        'Remove it, or change the owner decision and the store answers first. See docs/release.md.',
    );
  }
}

/**
 * Stop a store build that can read text messages or calls.
 *
 * Play removes an app that holds one of these permissions without an approved use,
 * and this app has none. A permission that a library adds is only visible after the
 * manifests are merged: `android-release.yml` checks that.
 */
function assertNoSmsAccess(config: ExpoConfig): void {
  if (!isStoreBuild()) return;
  const found = (config.android?.permissions ?? []).filter((name) =>
    /(^|[._])(SMS|MMS|WAP_PUSH|CALL_LOG)$/.test(name),
  );
  if (found.length > 0) {
    throw new Error(
      `Store build stopped: Waves Business must not ask for ${found.join(', ')}. See docs/release.md.`,
    );
  }
}

/**
 * Stop a store build whose policy and deletion pages are not on the website yet.
 *
 * Both stores want a policy for this app, not for Waves. Whether the pages really
 * answer needs the network: `scripts/check-legal-pages.mjs` checks that in the
 * release workflows. See docs/release.md.
 */
function assertLegalPagesPublished(): void {
  if (!isStoreBuild() || linkHostSetting.legal.published) return;
  throw new Error(
    'Store build stopped: the Waves Business privacy policy and deletion pages are not published. ' +
      'Publish them, then set legal.published in link-host.json. See docs/release.md.',
  );
}

/**
 * The host whose invite links open this app: `EXPO_PUBLIC_WEB_URL` when set (the
 * same variable `src/lib/webUrl.ts` builds links from), else `link-host.json`.
 */
function linkHost(): string {
  try {
    return new URL(process.env.EXPO_PUBLIC_WEB_URL ?? '').hostname;
  } catch {
    return linkHostSetting.current;
  }
}

/**
 * Stop a store build whose invite links would open Waves instead of this app.
 *
 * Until `current` is `intended`, every invite leads to the personal Waves site, which
 * knows no business. And a build that claims a `wavs.co.in` address, through a leftover
 * environment variable, would catch the invites of Waves. Whether the host really
 * answers needs the network: `scripts/check-link-host.mjs` checks that in the release
 * workflows. See docs/release.md.
 */
function assertLinkHost(): void {
  if (!isStoreBuild()) return;
  const { current, intended } = linkHostSetting;
  if (current !== intended) {
    throw new Error(
      `Store build stopped: invite links point to ${current}, the site of Waves, not to ${intended}. ` +
        `Put ${intended} online, then set current to ${intended} in link-host.json. ` +
        'See docs/release.md, "Switching the link host".',
    );
  }
  const waves = extraLinkHosts().filter((host) => /(^|\.)wavs\.co\.in$/.test(host));
  if (linkHost() !== intended || waves.length > 0) {
    throw new Error(
      `Store build stopped: this build would claim the links of ${[linkHost(), ...waves].join(', ')}. ` +
        `A store build claims ${intended} and no Waves address: remove ` +
        'EXPO_PUBLIC_WEB_URL, and the Waves host from EXPO_PUBLIC_EXTRA_LINK_HOSTS.',
    );
  }
}

/** The update function on this computer, as a phone or the emulator reaches it. */
const LOCAL_OTA_URL =
  /^http:\/\/(localhost|127\.0\.0\.1|10\.0\.2\.2):\d{2,5}\/functions\/v1\/business-ota$/;

/**
 * Where this build looks for updates, and which updates it accepts.
 *
 * The channel is `production` for a store build and `preview` for every other one, so
 * a test build never takes an update meant for the public. `OTA_CHANNEL` overrides it:
 * the update workflow needs the production config without making a store build.
 *
 * `BUSINESS_OTA_URL` points one test build at the update function on this computer, and
 * `BUSINESS_OTA_CERT` lets that build trust a throwaway certificate, so nobody needs the
 * real signing key to try an update. A store build refuses both.
 *
 * The code started as a copy of Waves, so a merge could bring the Waves server, project or
 * runtime back, and Waves would then replace this app on the phone. No build is made with
 * any of them. See docs/ota.md.
 */
function withOwnUpdates(config: ExpoConfig): ExpoConfig {
  const eas = (config.extra as { eas?: { projectId?: string } } | undefined)?.eas;
  const wrong = Object.entries({
    slug: [config.slug, ota.slug],
    owner: [config.owner, ota.owner],
    projectId: [eas?.projectId, ota.projectId],
    'updates.url': [config.updates?.url, ota.url],
  })
    .filter(([, [actual, expected]]) => actual !== expected)
    .map(([name, [actual]]) => `${name} is ${actual ?? 'missing'}`);
  if (!/^business-[1-9]\d*$/.test(String(config.runtimeVersion)))
    wrong.push(`runtimeVersion is ${String(config.runtimeVersion)}`);
  const localUrl = process.env.BUSINESS_OTA_URL;
  const localCert = process.env.BUSINESS_OTA_CERT;
  const channel = process.env.OTA_CHANNEL || (isStoreBuild() ? 'production' : 'preview');
  if (!ota.channels.includes(channel)) wrong.push(`the channel is ${channel}`);
  if (localUrl && !LOCAL_OTA_URL.test(localUrl))
    wrong.push('BUSINESS_OTA_URL is not the business-ota function on this computer');
  if (localCert && !localUrl) wrong.push('BUSINESS_OTA_CERT is set without BUSINESS_OTA_URL');
  if (isStoreBuild()) {
    if (localUrl) wrong.push('a store build must not use BUSINESS_OTA_URL');
    if (channel !== 'production') wrong.push('a store build must use the production channel');
  }
  if (wrong.length > 0) {
    throw new Error(
      `Build stopped: these are not the update settings of Waves Business: ${wrong.join(', ')}. ` +
        'See docs/ota.md.',
    );
  }
  return {
    ...config,
    updates: {
      ...config.updates,
      url: localUrl || ota.url,
      requestHeaders: { ...config.updates?.requestHeaders, 'expo-channel-name': channel },
      // Expo joins this to the project folder, so an absolute path has to become a relative one.
      ...(localCert ? { codeSigningCertificate: relative(__dirname, resolve(localCert)) } : {}),
    },
  };
}

/** `app.json` names the built-in host in several places; point all of them at `linkHost()`. */
function withLinkHost(config: ExpoConfig): ExpoConfig {
  const host = linkHost();
  return {
    ...config,
    ios: { ...config.ios, associatedDomains: [`applinks:${host}`] },
    android: {
      ...config.android,
      intentFilters: config.android?.intentFilters?.map((filter) =>
        filter.autoVerify === true && Array.isArray(filter.data)
          ? { ...filter, data: filter.data.map((entry) => ({ ...entry, host })) }
          : filter,
      ),
    },
  };
}

/**
 * Extra hosts that should open this app, from `EXPO_PUBLIC_EXTRA_LINK_HOSTS`
 * (comma-separated, none by default). Each gets the same universal-link and
 * App Link entries as the built-in host; the built-in one stays. Hosts are
 * validated so a typo cannot write a malformed manifest.
 */
function extraLinkHosts(): string[] {
  return (process.env.EXPO_PUBLIC_EXTRA_LINK_HOSTS ?? '')
    .split(',')
    .map((host) => host.trim().toLowerCase())
    .filter((host) => /^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$/.test(host));
}

function withExtraLinkHostsAndroid(android: ExpoConfig['android']): ExpoConfig['android'] {
  const hosts = extraLinkHosts();
  if (!android?.intentFilters || hosts.length === 0) return android;
  return {
    ...android,
    intentFilters: android.intentFilters.map((filter) =>
      filter.autoVerify === true && Array.isArray(filter.data)
        ? {
            ...filter,
            data: [
              ...filter.data,
              ...hosts.flatMap((host) =>
                (filter.data as { host?: string }[]).map((entry) => ({ ...entry, host })),
              ),
            ],
          }
        : filter,
    ),
  };
}

function withExtraLinkHostsIos(ios: ExpoConfig['ios']): ExpoConfig['ios'] {
  const hosts = extraLinkHosts();
  if (!ios || hosts.length === 0) return ios;
  return {
    ...ios,
    associatedDomains: [
      ...(ios.associatedDomains ?? []),
      ...hosts.map((host) => `applinks:${host}`),
    ],
  };
}

export default ({ config: fromAppJson }: ConfigContext): ExpoConfig => {
  assertNoSmsAccess(fromAppJson as ExpoConfig);

  // `app.json` arrives here already parsed, rather than being imported: that is
  // the shape `expo-doctor` recognises as "the dynamic config uses the static
  // one", and importing `./app.json` directly — which worked, and produced
  // identical output — failed that check and read as a project with two
  // configs disagreeing.
  const base = withLinkHost(fromAppJson as ExpoConfig);
  assertNoAds(base);

  const config = withOwnUpdates(base);

  const services = googleServicesFile();
  if (!services) reportMissingGoogleServices();
  const { googleServicesFile: _named, ...androidWithoutServices } = config.android ?? {};
  const androidBase = services
    ? { ...config.android, googleServicesFile: services }
    : androidWithoutServices;
  const androidLinked = withExtraLinkHostsAndroid(androidBase);

  const plist = googleServicesPlist();
  const iosBase = withExtraLinkHostsIos(
    plist ? { ...config.ios, googleServicesFile: plist } : config.ios,
  );

  // The native Maps SDK key, when one is set. Android takes it through Expo's
  // own `android.config.googleMaps`, which writes the manifest entry.
  //
  // iOS does not, any more. Expo's `ios.config.googleMapsApiKey` also adds a
  // `react-native-google-maps` pod, which react-native-maps stopped shipping
  // (it is the `react-native-maps/Google` subspec now), so with a key set every
  // iOS prebuild failed at `pod install`. The library's own config plugin does
  // the whole job the current way: the subspec, `GMSApiKey` in the Info.plist,
  // and `GMSServices.provideAPIKey` at launch.
  const androidKey = googleMapsKey('android');
  const withPush: ExpoConfig = {
    ...config,
    extra: { ...config.extra, commit: commit() },
    android: androidKey
      ? {
          ...androidLinked,
          config: { ...androidLinked?.config, googleMaps: { apiKey: androidKey } },
        }
      : androidLinked,
    ios: iosBase,
    // Both keys go to the maps plugin, not only iOS's: on Android it *removes*
    // `com.google.android.geo.API_KEY` from the manifest when it is not handed
    // `androidGoogleMapsApiKey`, undoing the entry `android.config.googleMaps`
    // just wrote — and a Google map with no key does not render blank on
    // Android, it takes the whole app down the moment it mounts.
    //
    // iOS is handed no key on purpose: iOS maps are Apple Maps now, and the
    // plugin only adds the Google Maps iOS SDK subspec (and `GMSApiKey`) when
    // `iosGoogleMapsApiKey` is set. Nothing else on iOS uses that SDK (Google
    // sign-in and Drive are separate pods), so leaving it out drops the pod.
    plugins: androidKey
      ? [...(config.plugins ?? []), ['react-native-maps', { androidGoogleMapsApiKey: androidKey }]]
      : config.plugins,
  };

  const googleSignIn = googleSignInPlugin();
  const withGoogleSignIn: ExpoConfig = googleSignIn
    ? { ...withPush, plugins: [...(withPush.plugins ?? []), googleSignIn] }
    : withPush;

  const organization = process.env.SENTRY_ORG;
  const project = process.env.SENTRY_PROJECT;
  assertLegalPagesPublished();
  assertLinkHost();
  if (!organization || !project) return withGoogleSignIn;

  return {
    ...withGoogleSignIn,
    plugins: [
      ...(withGoogleSignIn.plugins ?? []),
      [
        '@sentry/react-native/expo',
        { organization, project, url: process.env.SENTRY_URL ?? 'https://sentry.io/' },
      ],
    ],
  };
};
