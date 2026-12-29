# Updates over the air

A change to the JavaScript or the pictures can reach phones without a store release. Waves Business has its **own**
update system, built like the one of Waves and separate from it in every part.

> **Owner rule:** an update through GitHub Actions is only for publishing to the public, each time after the owner's
> yes. To let the owner check a change, build it on this computer and install it over adb: [AGENTS.md](../AGENTS.md).

**Nothing is published and the server side is not set up yet.** The app works the same until it is.

| Part            | Waves Business                                                 | Never                      |
| --------------- | -------------------------------------------------------------- | -------------------------- |
| Function        | `business-ota`, in the Waves repo                              | `ota`                      |
| Bucket          | `waves-business-ota`                                           | any Waves bucket           |
| Signing key     | `~/.waves-business/ota/private-key.pem`, in no repository      | the key in `~/.waves-keys` |
| Certificate     | `apps/business/certs/certificate.pem`, inside the app          | a copy of the Waves one    |
| Runtime         | `business-1`, then `business-2`                                | `native-…`                 |
| Names on GitHub | `BUSINESS_OTA_…`                                               | names Waves uses           |
| Expo project    | Its id is in `app.json`, for notifications only. No EAS Update | the Waves project          |

[`ota-identity.json`](../apps/business/ota-identity.json) holds these values. No build is made and nothing is published
when the app config says something else, and `test/otaConfig.test.ts` fails when the certificate is the Waves one.

## How it works

1. `scripts/ota-publish.mjs` uploads the files, then a **manifest it signs**, then the pointer `latest.json` **last**. No
   phone sees an update that is only half there.
2. The app asks `business-ota` with its runtime, platform and channel. The function passes the signed manifest on
   unchanged. It has no key, so whoever breaks into it or the bucket still cannot get code onto a phone.
3. The app downloads in the background, checks the signature against its certificate and each file against the
   manifest, and shows "update ready". It is used after a restart.

**When something is wrong the app simply starts.** It waits 0 ms for the server and opens what it already has. A server
that is missing, slow or answers 404 means no update, and an update signed with another key is thrown away.

**Channels.** A store build asks for `production`; every other build asks for `preview`. So a test build never takes an
update meant for the public.

**Runtime.** `business-1` stands for one state of the native code. `native-fingerprint.json` holds the fingerprint of that
state, and a publish stops when the code no longer matches it. After a change to native code, a native package or a
config plugin: raise the runtime in `app.json`, make a store build, and record the new fingerprint.

## Set up once

The owner does these; [owner-steps.md](store/owner-steps.md) has them as a checklist.

1. **Key.** It was made on 2026-12-29 at `~/.waves-business/ota/private-key.pem` on the owner's computer. Keep a second
   copy in a safe place. If it is lost, phones can only be reached by a new store build with a new certificate. Check the
   pair, from `apps/business`: `node scripts/ota-keys.mjs check`.
2. **Bucket.** Cloudflare > R2 > create `waves-business-ota`, with a public custom domain.
3. **Two bucket keys.** Cloudflare > R2 > API tokens, both for this bucket only. No Waves token changes.
   - The **publishing key**, Object Read & Write. It goes to GitHub, step 4.
   - The **reading key**, Object Read only. It goes to Supabase, step 6. Never put the publishing key there.
4. **GitHub environments** (Settings > Environments) `ota-production` and `ota-preview`. Only the branch `main`; the owner
   as required reviewer on `ota-production`. In both:

   | Name                                | Kind     | Value                                            |
   | ----------------------------------- | -------- | ------------------------------------------------ |
   | `BUSINESS_OTA_R2_ACCOUNT_ID`        | Secret   | Cloudflare account id                            |
   | `BUSINESS_OTA_R2_ACCESS_KEY_ID`     | Secret   | The publishing key                               |
   | `BUSINESS_OTA_R2_SECRET_ACCESS_KEY` | Secret   | The publishing key                               |
   | `BUSINESS_OTA_PRIVATE_KEY`          | Secret   | The whole text of the key file                   |
   | `BUSINESS_OTA_R2_BUCKET`            | Variable | `waves-business-ota`                             |
   | `BUSINESS_OTA_ASSET_BASE_URL`       | Variable | The bucket's public address, starting `https://` |

5. **A repository variable** `BUSINESS_PUBLIC_ENV`: only the `EXPO_PUBLIC_…` lines of `BUSINESS_BUILD_ENV`
   ([release.md](release.md)). Everybody can read a variable, and every copy of the app holds these values. The bundle
   needs the same ones as the store build, or an update would switch off Google sign-in, purchases or crash reports.
6. **Server.** Supabase > Edge Functions > Secrets, then deploy `business-ota` from the Waves repo:

   | Name                                  | Value                 |
   | ------------------------------------- | --------------------- |
   | `BUSINESS_OTA_R2_ACCOUNT_ID`          | The same as on GitHub |
   | `BUSINESS_OTA_R2_BUCKET`              | The same as on GitHub |
   | `BUSINESS_OTA_READ_ACCESS_KEY_ID`     | The reading key       |
   | `BUSINESS_OTA_READ_SECRET_ACCESS_KEY` | The reading key       |

   While one is missing the function answers "no update".

7. **Fingerprint.** `apps/business/native-fingerprint.json` is still empty, and every publish stops until it is filled.
   After the release code and the variable of step 5 are in place on `main`, and **before the store build**:
   1. Run `ota-fingerprint.yml` from `main`. It prints one value for Android and one for iOS, and fails because they are
      not recorded. That is expected.
   2. Put both in the file, merge that, and run the workflow again. It must pass.
   3. Make the store build from that commit. If anything native changes before it, start again at 1.

Only a build that already has the certificate and this address can take updates, so all this has to be in the **first**
store version.

## Publish

1. The change is merged and the owner said yes to this update.
2. Actions > "OTA update" > Run workflow, from `main`: one platform, the channel, and what changed. Run it again for the
   other platform.
3. The `build` job has no secrets. The `verify` job compares the native code with the last public update. Read its result.
4. For `production` the `publish` job waits for the owner's approval. Note the **folder id** it prints.

## Go back

On the computer with the key, with the six values above set, from `apps/business`:

```sh
node scripts/ota-publish.mjs --rollback <folder id> --platform android --channel production
```

Phones see it as a newer update with the old files. The folder must belong to the runtime now in `app.json`.

## Try an update on this computer

No Cloudflare, no GitHub and not the real key. Keep the throwaway files on the same drive as the repository.

```sh
cd apps/business
node scripts/ota-keys.mjs generate --key D:/try/key.pem --cert D:/try/cert.pem

# A test build that asks this computer and trusts the throwaway certificate.
export BUSINESS_OTA_URL=http://localhost:54390/functions/v1/business-ota BUSINESS_OTA_CERT=D:/try/cert.pem
# ... prebuild, assemblePreview and install as in AGENTS.md; then: adb reverse tcp:54390 tcp:54390

# An update for it, after changing something you can see.
npx expo export --platform android --output-dir dist
node scripts/ota-publish.mjs --prepare --out D:/try/out --platform android --channel preview
BUSINESS_OTA_ASSET_BASE_URL=http://localhost:54390 BUSINESS_OTA_PRIVATE_KEY="$(cat D:/try/key.pem)" \
  node scripts/ota-publish.mjs --out D:/try/out --cert D:/try/cert.pem --platform android --channel preview
```

Then, in the Waves repo, run `scripts/business-ota-local.ts D:/try/out`; its `docs/ota.md` has the full command. With
`supabase functions serve` the address is `http://localhost:54321/functions/v1/business-ota`.

- Settings > App updates shows the update after a check and a restart.
- Sign the next one with another key: the app must stay as it is.
- Stop the server: the app must start as usual.
- "Code signing verification failed" in `adb logcat -s dev.expo.updates` can also mean an unsafe asset name in the manifest,
  such as one with a backslash: Expo reports both with the same message.

A store build refuses both variables.

## What the stores allow

Checked on 2026-12-29 against the current texts.

- **Apple**, [Developer Program License Agreement 3.3.1(B)](https://developer.apple.com/support/terms/apple-developer-program-license-agreement/):
  interpreted code may be downloaded if it does not change the main purpose of the app or add features that do not fit
  what was advertised, does not bypass the security of the system, and creates no store for other apps.
  [Guideline 2.5.2](https://developer.apple.com/app-store/review/guidelines/) is stricter in words: no downloaded code
  "which introduces or changes features or functionality".
- **Google**, [Device and Network Abuse](https://support.google.com/googleplay/android-developer/answer/16559646): an app
  may not update itself outside Play or download executable code. Code that runs in an interpreter with only indirect
  access to Android is excepted, but what it loads must keep to every other policy.

Ours is JavaScript only, run by the engine inside the app, and signed. So keep to this:

- Updates are for repairs, texts and small improvements. **A new feature goes into a store version**, and is reviewed.
- Never use one to show something the reviewer did not see, or to change purchases, permissions, tracking or what the
  privacy answers say.
- The app offers the restart and never forces it.
