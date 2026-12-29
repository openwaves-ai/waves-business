# Releasing Waves Business

How a store build of this app is made, and what has to exist first. Neither workflow has run yet:
**[store-readiness.md](store-readiness.md) says what still blocks a submission.**

Waves Business (`app.waves.business`) is a separate app from Waves (`app.waves.mobile`). It needs its own
signing keys, store entries and ids. Never copy a Waves value into this repo or its secrets. The database
and the Apple team are shared.

Store builds run on GitHub Actions. **EAS builds and EAS Update are not used.** There is an Expo project of our own, for
notifications only (owner decision, 2026-12-29).

| Workflow              | Makes, as an artifact kept 7 days | Uploads only when ticked                                              |
| --------------------- | --------------------------------- | --------------------------------------------------------------------- |
| `android-release.yml` | Signed bundle (AAB)               | `upload_to_play`: Play internal testing, as a draft unless you choose |
| `ios-build.yml`       | Signed IPA                        | `upload_to_testflight`: App Store Connect. Review is started by hand  |

Both start by hand only (`workflow_dispatch`), and an upload runs from `main` only.

Small repairs can later reach phones without a store build: [ota.md](ota.md). Business has its own update server,
bucket and signing key for that. The address and the certificate are part of the app, so they must be right in the
**first** store version. A store build stops when the update settings are not those of Waves Business.

The repository is public, so anybody signed in to GitHub can download an artifact. The files hold no
private key: only what every installed copy of the app holds too, such as the Firebase file and the Maps
key. Limit those keys to this app in Google Cloud. Do not run a build of something that must stay unseen.

## Secrets

Create one GitHub environment, `release` (Settings > Environments), with the owner as required reviewer
and `main` as the only allowed branch. Put everything below in it, not on the repository.

"base64" below means, in Git Bash or on a Mac: `base64 -w0 file | clip` or `base64 -i file | pbcopy`.

| Name                                   | For             | How to make it                                                                                                                                |
| -------------------------------------- | --------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `BUSINESS_BUILD_ENV`                   | Both            | Text, one `NAME=value` a line, no quotes. The lines are listed below                                                                          |
| `SENTRY_AUTH_TOKEN`                    | Both, optional  | Sentry > Auth Tokens. Without it crash reports work, but their stack traces are hard to read                                                  |
| `GOOGLE_SERVICES_JSON_B64`             | Android         | Firebase > Project settings > Android app `app.waves.business` > `google-services.json`, base64                                               |
| `WAVES_BUSINESS_UPLOAD_KEYSTORE_B64`   | Android         | The new `.jks` made below, base64                                                                                                             |
| `WAVES_BUSINESS_UPLOAD_STORE_PASSWORD` | Android         | Chosen when making the key                                                                                                                    |
| `WAVES_BUSINESS_UPLOAD_KEY_ALIAS`      | Android         | `upload`, if made as below                                                                                                                    |
| `WAVES_BUSINESS_UPLOAD_KEY_PASSWORD`   | Android         | Chosen when making the key                                                                                                                    |
| `WAVES_BUSINESS_UPLOAD_SHA1`           | Android         | A **variable**, not a secret. `keytool -list -v -keystore <file>`, the SHA1 line. The build fails if the bundle has another signature         |
| `GOOGLE_SERVICE_ACCOUNT_KEY`           | Play upload     | Google Cloud > IAM > Service accounts > Keys > JSON, pasted as is. Invite its email in Play Console > Users and permissions, this app only    |
| `GOOGLE_SERVICE_INFO_PLIST_B64`        | iOS             | Firebase > Project settings > iOS app `app.waves.business` > `GoogleService-Info.plist`, base64                                               |
| `IOS_DIST_CERT_P12_B64`                | iOS             | The distribution certificate with its private key, made below, base64                                                                         |
| `IOS_DIST_CERT_PASSWORD`               | iOS             | Chosen when making the `.p12`                                                                                                                 |
| `IOS_PROVISIONING_PROFILE_B64`         | iOS             | The App Store profile for `app.waves.business`, made below, base64                                                                            |
| `ASC_API_KEY_P8_B64`                   | TestFlight only | App Store Connect > Users and Access > Integrations > App Store Connect API > new key, role App Manager. The `.p8`, base64. It downloads once |
| `ASC_API_KEY_ID`                       | TestFlight only | The Key ID shown beside that key                                                                                                              |
| `ASC_API_ISSUER_ID`                    | TestFlight only | The Issuer ID at the top of the same page                                                                                                     |

### Lines in `BUSINESS_BUILD_ENV`

| Line                                                                   | Needed for   | From                                                                                                                   |
| ---------------------------------------------------------------------- | ------------ | ---------------------------------------------------------------------------------------------------------------------- |
| `GOOGLE_MAPS_ANDROID_KEY`                                              | Android      | Google Cloud, limited to this package, its signing SHA-1 and the Maps SDK. Without it the app crashes when a map opens |
| `EXPO_PUBLIC_GOOGLE_CLIENT_ID_WEB`, `EXPO_PUBLIC_GOOGLE_CLIENT_ID_IOS` | Google login | Google Cloud > Credentials. Also make an Android client for the package and SHA-1                                      |
| `EXPO_PUBLIC_REVENUECAT_ANDROID_KEY`, `EXPO_PUBLIC_REVENUECAT_IOS_KEY` | Purchases    | RevenueCat: the public keys of this app's own entries                                                                  |
| `EXPO_PUBLIC_SENTRY_DSN`, `SENTRY_ORG`, `SENTRY_PROJECT`               | Crashes      | Sentry: a project for this app                                                                                         |
| `EXPO_PUBLIC_APP_STORE_ID`                                             | iOS links    | App Store Connect. Without it the iOS "update" and "rate" links have nowhere to go                                     |

The Supabase address and publishable key are public and are in `apps/business/public-build-values.txt`.

### The website's setting for crash reports

`NEXT_PUBLIC_SENTRY_DSN` belongs in the hosting of `apps/business-web`, not in `BUSINESS_BUILD_ENV`. It is optional and
public: the key of this app's project in Sentry. With it the website reports crashes, and timings for 1 in 10 page loads
and requests; without it, nothing. It is read when the site is built, so a change needs a new web build.

### The iOS certificate and profile

One team can hold only a few distribution certificates, and Waves uses one too. Never revoke one to make
room without checking who signs with it.

1. Private key and request, on any computer, outside the repository:

   ```sh
   openssl genrsa -out ~/keys/waves-business-dist.key 2048
   openssl req -new -key ~/keys/waves-business-dist.key -out ~/keys/dist.csr -subj "/CN=Waves Business"
   ```

2. developer.apple.com > Certificates > new > **Apple Distribution**. Upload `dist.csr`, download the `.cer`.
3. Join both into the `.p12`. It asks for the password that goes in `IOS_DIST_CERT_PASSWORD`:

   ```sh
   openssl x509 -inform DER -in ~/keys/distribution.cer -out ~/keys/distribution.pem
   openssl pkcs12 -export -legacy -inkey ~/keys/waves-business-dist.key -in ~/keys/distribution.pem \
     -out ~/keys/waves-business-dist.p12
   ```

   `-legacy` matters with OpenSSL 3: without it macOS says the password is wrong.

4. Identifiers > App ID `app.waves.business`, with Associated Domains, Push Notifications and
   Sign in with Apple. No App Group: the app has no extensions.
5. Profiles > new > **App Store Connect**, for that App ID and certificate. Name it with letters, digits,
   spaces and dashes. Make it again whenever a capability or the certificate changes, and once a year.

## No ads: a store build stops if they come back

Waves Business has no ads (owner decision, 2026-12-29), and the listings and both privacy forms say so.
`app.config.ts` refuses to build for a store (`WAVES_STORE_BUILD=1`, which the release workflows set) when
an ad package or plugin, a Google test ad id, or an `ADMOB` setting is present. The Android advertising ID
permission is in `blockedPermissions`, so a dependency cannot add it either.

What an ad used to give is now simply there, or bought:

| Before: watch an ad for  | Now                                                                                    |
| ------------------------ | -------------------------------------------------------------------------------------- |
| An export (PDF or Excel) | Free, no gate and no credits                                                           |
| Another business         | No ad step. The first is free, each further one is a subscription, as the server rules |
| Voice commands           | Free: the phone's own speech service. Cloud voice and credits are not in this app      |

The server functions for ads belong to the Waves repo and are untouched; this app no longer calls them.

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
3. Build: `gh workflow run android-release.yml`. Take the AAB from the run and test it.
4. Build and upload: `gh workflow run android-release.yml -f upload_to_play=true`. This leaves a draft on the
   internal testing track; add `-f status=completed` to give it to the testers at once.

The build stops if anything asks for text messages or the call log: `app.config.ts` checks the permissions this
app declares, and the workflow checks the merged manifest for those a library adds.

The **first** bundle must be uploaded by hand in Play Console, because the API does not know the package
before that. Until the app is first published Play accepts only `status=draft`. To check an upload without
making one, run `scripts/play-upload.mjs` with `--dry-run` on a computer that has the service account.

## iOS release

1. Raise `expo.version` when people should see a new number. The build number is the workflow's own run
   number, so it always rises.
2. Build: `gh workflow run ios-build.yml`. The log prints the permission texts and the privacy manifest
   found inside the IPA. Read them.
3. Build and upload: `gh workflow run ios-build.yml -f upload_to_testflight=true`. The app must exist in App
   Store Connect first. Nothing is sent to review.

An App Store IPA cannot be installed from the file; TestFlight is the way to try it on a phone.

## Push notifications

The server sends through Expo's push service, which passes a message on to Google or Apple. The free Expo project for
that is `waves-business`, owner `dmadan86`; its id is in `app.json`. Nothing is built or updated there. Never use the
Waves project: its tokens and keys belong to Waves.

**No notification arrives until the project has the keys below.** The app stays quiet meanwhile. An Android build
without the Firebase file sees that it cannot get a token, does not ask for permission, and says in Settings >
Notifications that push is not set up. Reminders the phone makes itself and the Activity list keep working.

At expo.dev, open the project > Project settings > Credentials:

1. **Android**: add the application identifier `app.waves.business`, then Service credentials > FCM V1 service account
   key. Make the key in Google Cloud for the Firebase project that has `app.waves.business`: IAM > Service accounts, an
   account of its own with the role "Firebase Cloud Messaging API Admin", then Keys > JSON.
2. **iOS**: add the bundle identifier `app.waves.business`, then a push key: the `.p8` from developer.apple.com > Keys > new
   key with Apple Push Notifications service, with its Key ID and the Team ID. A team can have two such keys. If both exist,
   one can serve both apps; never revoke one.
3. Test with one phone of each kind before the store text or the review notes promise notifications.

Neither file belongs in the repository or on GitHub.

## The policy and deletion pages

Both stores want a privacy policy and a deletion page for Waves Business itself. Their addresses are in
`apps/business/link-host.json`, under `legal`: `openwaves.ai/<language>/business/privacy` and
`.../business/delete-account`. They did not exist on 2026-12-29, so `published` is `false`: the app opens the Waves
pages meanwhile, and **every store build stops**, in `app.config.ts` and at the start of both release workflows.

1. Publish both pages in en, hi, ta and ar. The text starts from
   [store/privacy-policy-draft.md](store/privacy-policy-draft.md), after a lawyer has read it.
2. Set `published` to `true` and run `node scripts/check-legal-pages.mjs`. Each page must answer 200 at its own
   address, without a redirect, and name Waves Business. The workflows run the same check.
3. Merge it, and use the same two addresses in the store consoles.

## Switching the link host

Invite links should live on `business.openwaves.ai`. That site did not answer on 2026-12-29, so
`apps/business/link-host.json` still says `"current": "app.wavs.co.in"`, which opens Waves: an
invite to a business would land on a site that knows no business. So **every store build stops** until `current`
is `business.openwaves.ai`, in `app.config.ts` and at the start of both release workflows. Do these in order:

1. Deploy `apps/business-web` and point `business.openwaves.ai` at it.
2. Set `ANDROID_APP_CERT_SHA256` there: the Play app-signing SHA-256, then the upload key's, separated by a
   comma. Play Console > App integrity shows both. Set `NEXT_PUBLIC_APP_STORE_ID` once it exists.
3. Set `current` to `business.openwaves.ai` in `link-host.json`. The app's links, the iOS associated
   domain and the Android intent filter all follow it, so the app no longer claims any `wavs.co.in` address
   and leaves the invites of Waves alone. The scanner and "paste a link" stop reading Waves links with the same change.
4. Run `node scripts/check-link-host.mjs`. `/.well-known/assetlinks.json`,
   `/.well-known/apple-app-site-association` and `/join` must answer 200 there without a redirect, and the two
   files must name `app.waves.business` with a certificate and the invite paths. The workflows run the same
   check, and later look for a leftover `wavs.co.in` in the built app. Merge the change when it passes.
5. Add the host to the redirect addresses in Supabase, make a new store build, and open an invite link on
   a phone of each kind. Android checks the file when the app is installed.

`EXPO_PUBLIC_WEB_URL` overrides the file for one build, for testing. Leave it out of `BUSINESS_BUILD_ENV`, or set
it to `https://business.openwaves.ai`: a store build stops on any other host, and on a Waves host in
`EXPO_PUBLIC_EXTRA_LINK_HOSTS`.

## Before each submission

- Run `bash ~/.claude/hooks/app-store-compliance-guard.sh apps/business`, and read every finding.
- [store/play-listing.md](store/play-listing.md) and [store/app-store-listing.md](store/app-store-listing.md)
  still match the build: SDKs, permissions, ads.
- `store-readiness.md` has no open blocker.
