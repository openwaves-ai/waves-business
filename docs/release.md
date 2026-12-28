# Releasing Waves Business

How a store build of this app is made, and what has to exist first. Nothing here has been run
against a store yet: **[store-readiness.md](store-readiness.md) says what still blocks a submission.**

Waves Business (`app.waves.business`) is a separate app from Waves (`app.waves.mobile`). It needs its
own EAS project, upload key, store entries and ids. Never copy a Waves value into this repo or its
secrets. The database, the EAS account and the Apple team are shared.

| Workflow              | Makes                                         | Sends to                                            |
| --------------------- | --------------------------------------------- | --------------------------------------------------- |
| `android-release.yml` | Signed Play bundle (AAB)                      | Play, internal track as a draft. Dry run by default |
| `ios-build.yml`       | IPA through `eas build --local`               | App Store Connect, only with `submit` ticked        |
| `android-build.yml`   | Test APK through EAS (development or preview) | Nowhere                                             |

All three start by hand only (`workflow_dispatch`). There is no OTA workflow, and `updates.enabled` is
`false` in `app.json`: OTA stays off until the owner turns it on.

## What to create, and where each value goes

Create two GitHub environments, `play-release` and `app-store-release`, each with the owner as required
reviewer. Put the secrets in them, not on the repository.

| Name                                   | Kind, environment      | Where it comes from                                                                                     |
| -------------------------------------- | ---------------------- | ------------------------------------------------------------------------------------------------------- |
| `GOOGLE_SERVICES_JSON_B64`             | secret, play           | Firebase console: add an Android app `app.waves.business`, download `google-services.json`, base64 it   |
| `GOOGLE_SERVICE_INFO_PLIST_B64`        | secret, app-store      | Firebase console: add an iOS app `app.waves.business`, download `GoogleService-Info.plist`, base64 it   |
| `WAVES_BUSINESS_UPLOAD_KEYSTORE_B64`   | secret, play           | The new `.jks` made below, base64                                                                       |
| `WAVES_BUSINESS_UPLOAD_STORE_PASSWORD` | secret, play           | Chosen when making the key                                                                              |
| `WAVES_BUSINESS_UPLOAD_KEY_ALIAS`      | secret, play           | `upload`, if made as below                                                                              |
| `WAVES_BUSINESS_UPLOAD_KEY_PASSWORD`   | secret, play           | Chosen when making the key                                                                              |
| `WAVES_BUSINESS_UPLOAD_SHA1`           | **variable**, play     | `keytool -list -v -keystore <file>`, the SHA1 line. The build fails if the bundle has another signature |
| `GOOGLE_SERVICE_ACCOUNT_KEY`           | secret, play           | Google Cloud service account JSON, invited in Play Console > Users and permissions for this app         |
| `EXPO_TOKEN`                           | secret, app-store      | expo.dev > account settings > access tokens. `android-build.yml` needs it as a repository secret        |
| `BUSINESS_BUILD_ENV`                   | secret, both           | `NAME=value` lines, no quotes. Listed below                                                             |
| `SENTRY_AUTH_TOKEN`                    | secret, both, optional | Sentry > auth tokens. Without it crash reports work, but their stack traces are hard to read            |

Not secrets, but committed to the repo once they exist:

- `apps/business/app.json`: `extra.eas.projectId` and `owner`, from `eas init` run in `apps/business`. The
  EAS slug must be `waves-business`. If `eas init` writes an `updates.url`, take it out again.
- `apps/business/eas.json`: `submit.production.ios.ascAppId`, the Apple ID number of the new App Store
  Connect entry.

`eas build` also needs iOS signing for `app.waves.business`. EAS makes it the first time somebody runs
`eas credentials` in `apps/business` and signs in to Apple.

### Lines in `BUSINESS_BUILD_ENV`

| Line                                                                                                           | Needed for   | From                                                                                                                   |
| -------------------------------------------------------------------------------------------------------------- | ------------ | ---------------------------------------------------------------------------------------------------------------------- |
| `GOOGLE_MAPS_ANDROID_KEY`                                                                                      | Android      | Google Cloud, limited to this package, its signing SHA-1 and the Maps SDK. Without it the app crashes when a map opens |
| `EXPO_PUBLIC_GOOGLE_CLIENT_ID_WEB`, `EXPO_PUBLIC_GOOGLE_CLIENT_ID_IOS`                                         | Google login | Google Cloud > Credentials. Also make an Android client for the package and SHA-1                                      |
| `EXPO_PUBLIC_REVENUECAT_ANDROID_KEY`, `EXPO_PUBLIC_REVENUECAT_IOS_KEY`                                         | Purchases    | RevenueCat: the public keys of this app's own entries                                                                  |
| `EXPO_PUBLIC_SENTRY_DSN`, `SENTRY_ORG`, `SENTRY_PROJECT`                                                       | Crashes      | Sentry: a project for this app                                                                                         |
| `EXPO_PUBLIC_APP_STORE_ID`                                                                                     | iOS links    | App Store Connect. Without it the iOS "update" and "rate" links have nowhere to go                                     |
| `ADMOB_ANDROID_APP_ID`, `ADMOB_IOS_APP_ID`, `EXPO_PUBLIC_ADMOB_<UNIT>_ANDROID`, `EXPO_PUBLIC_ADMOB_<UNIT>_IOS` | Ads          | AdMob: entries for this app. See below                                                                                 |

`<UNIT>` is each of `REWARDED`, `NATIVE`, `BANNER`, `INTERSTITIAL`, `REWARDED_INTERSTITIAL`.

The Supabase address and publishable key are public and come from `eas.json`.

## Ads: a store build stops on test ids

`app.config.ts` refuses to build for a store (EAS production profile, or `WAVES_STORE_BUILD=1`, which the
release workflows set) while any ad id is missing or is one of Google's test ids. There are two ways past it:

1. **Remove ads from this app (recommended).** A business tool showing ads next to staff wages is a poor
   fit, and ads bring most of the "shared data" answers in both privacy forms. Ads show in two places
   (profile and voice), plus the reward ads for credits, exports and an extra business. Taking out the
   `react-native-google-mobile-ads` plugin, the package and those places ends the check too.
2. Keep ads: create this app in AdMob, fill in all the ids above, and answer "contains ads" with yes.

The owner decides. Until then no store build can be made, on purpose.

## The Play upload key

Make it once, outside the repository, and back it up away from the machine:

```sh
keytool -genkeypair -v -keystore ~/keys/waves-business-upload.jks \
  -alias upload -keyalg RSA -keysize 2048 -validity 10000
```

For a bundle built on a laptop, put these in `~/.gradle/gradle.properties`:

```properties
WAVES_BUSINESS_UPLOAD_STORE_FILE=C:/Users/you/keys/waves-business-upload.jks
WAVES_BUSINESS_UPLOAD_STORE_PASSWORD=...
WAVES_BUSINESS_UPLOAD_KEY_ALIAS=upload
WAVES_BUSINESS_UPLOAD_KEY_PASSWORD=...
```

The names differ from Waves' `WAVES_UPLOAD_*` on purpose: both live in the same file, and shared names
would sign this app with the Waves key. Without them `assembleRelease` makes a debug-signed APK for
sideloading and `bundleRelease` stops. Enrol in Play App Signing when the app is created.

## Android release

1. Raise `expo.android.versionCode` in `apps/business/app.json` for every upload, and `expo.version` when
   people should see a new number. Merge it.
2. Add `docs/release/play-notes-<version>.txt` (500 characters at most).
3. Dry run: `gh workflow run android-release.yml -f dry_run=true`. It builds, checks the signature, asks
   Play to validate the edit, and deletes the edit.
4. Release: `gh workflow run android-release.yml -f dry_run=false`. This leaves a draft on the internal track.

The **first** bundle must be uploaded by hand in Play Console, because the API does not know the package
before that. Take it from the workflow run: the AAB is kept as an artifact for 7 days, even when the Play
step after it fails. Until the app is first published Play accepts only `status=draft`.

## iOS release

1. Raise `expo.version` when people should see a new number. EAS raises the build number.
2. `gh workflow run ios-build.yml -f profile=production`. The log prints the permission texts and the
   privacy manifest found inside the IPA. Read them.
3. Add `-f submit=true` to send it to App Store Connect. This only uploads: review is started by hand.

## Switching the link host

Invite links should live on `business.openwaves.ai`. That site did not answer on 2026-12-29, so
`apps/business/link-host.json` still says `"current": "app.wavs.co.in"`, which opens Waves. Do these in order:

1. Deploy `apps/business-web` and point `business.openwaves.ai` at it.
2. Set `ANDROID_APP_CERT_SHA256` there: the Play app-signing SHA-256, then the upload key's, separated by a
   comma. Play Console > App integrity shows both. Set `NEXT_PUBLIC_APP_STORE_ID` once it exists.
3. Check `https://business.openwaves.ai/.well-known/assetlinks.json` and
   `/.well-known/apple-app-site-association`: both must answer 200, without a redirect, and name
   `app.waves.business`.
4. Set `current` to `business.openwaves.ai` in `link-host.json`. The app's links, the iOS associated
   domain and the Android intent filter all follow it.
5. Add the host to the redirect addresses in Supabase, make a new store build, and open an invite link on
   a phone of each kind. Android checks the file when the app is installed.

`EXPO_PUBLIC_WEB_URL` overrides the file for one build, for testing.

## Before each submission

- Run `bash ~/.claude/hooks/app-store-compliance-guard.sh apps/business`, and read every finding.
- [store/play-listing.md](store/play-listing.md) and [store/app-store-listing.md](store/app-store-listing.md)
  still match the build: SDKs, permissions, ads.
- `store-readiness.md` has no open blocker.
