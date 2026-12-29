# Store readiness

**Verdict (2026-12-29): blocked. Do not submit.**

Source: the compliance scanner, with every critical finding read by hand against the code (see "Last scan"
below). No store build has been made, no built IPA or AAB was inspected, and nobody has checked the Apple, Google
or Firebase consoles, so account items are listed as open rather than failed. How to make a build and what it
needs: [release.md](release.md).

The owner's checklist, in order and with links: [store/owner-steps.md](store/owner-steps.md).

## Blockers

| #   | Store | What is wrong                                                                                                                                                               | What is left to do                                                                                                                                           |
| --- | ----- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | Both  | No Firebase config, no Android upload key, no Apple certificate or profile, and no store entries, so there is no store build to submit                                      | Create them and fill in the secrets: list in [release.md](release.md)                                                                                        |
| 2   | Apple | The privacy manifest is now declared in `app.json`, but nobody has seen it inside a built IPA                                                                               | Make a build. `ios-build.yml` prints the manifest and fails without one                                                                                      |
| 3   | Both  | Links still use `app.wavs.co.in`, so an invite opens Waves (Apple 2.1, broken flow). The host is one setting, `link-host.json`, and a store build stops until it is changed | Put `business.openwaves.ai` online, then follow "Switching the link host" in release.md                                                                      |
| 4   | Both  | Reviewers need a working login to a company with sample data (Apple 2.1, Play app access)                                                                                   | Create a demo owner and a demo employee. The notes with placeholders are in [store/](store/)                                                                 |
| 5   | Both  | Waves Business has no policy page or deletion page of its own; the live ones are for Waves (5.1.1, Data safety)                                                             | Drafted in [store/privacy-policy-draft.md](store/privacy-policy-draft.md). A lawyer reads it, the owner publishes both pages. Until then a store build stops |

## High risk

| #   | Store | What                                                                                                                              | State                                                                                                                                                                                                                                                                 |
| --- | ----- | --------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 6   | Apple | Same developer, shared code and shared accounts with Waves can read as a duplicate app (4.3)                                      | Open. Wording and review notes are drafted. Company-only screenshots are still to make, and Waves still has its own business space                                                                                                                                    |
| 7   | Both  | Privacy label and Data safety form must match every SDK                                                                           | Drafted from the code in [store/](store/). Check them against the built app and a network capture                                                                                                                                                                     |
| 8   | Both  | Staff details are entered by an employer, not by the person                                                                       | Open. The policy should say who is responsible for staff data (employer) and how an employee asks for a copy or removal                                                                                                                                               |
| 9   | Apple | Extra businesses and extra storage are subscriptions; prices and terms must show before buying (3.1.2)                            | Not tested: no products exist for this app yet. Test buying and restoring in the sandbox                                                                                                                                                                              |
| 10  | Both  | Push notifications from the server do not arrive yet: the Expo project exists, but has no Firebase or Apple key                   | Open. The app says so honestly and does not crash. What to add: "Push notifications" in [release.md](release.md)                                                                                                                                                      |
| 11  | Both  | The export is not complete: the server's file leaves out attendance, clients, estimates and client bills, orders, tasks and files | The words are corrected in both apps, in four languages, and a test keeps them so. Checked against `business-export-data` (Waves branch `feat/business-functions`, ba1921647). Widening the file is a later feature: add those tables to JSON first, then CSV and PDF |

## Updates over the air

The app can take JavaScript updates from its own signed server; nothing is published yet. Both stores allow this for
interpreted code that does not change what the app is for: Apple's license agreement 3.3.1(B), and Google's Device and
Network Abuse policy. Apple's guideline 2.5.2 is stricter in words, so a new feature goes into a store version and an update
only repairs. The texts, links and our rules: "What the stores allow" in [ota.md](ota.md).

Tried on an Android tablet on 2026-12-29, with a preview build and a server on our own computer: a good update arrived and
ran after a restart, one signed with another key was refused, and the app opened with the server missing, silent or
answering 404. Not tried yet: an iPhone, a store build, and the real server and bucket.

## Later features

- The account export holds attendance, clients, estimates and client bills, orders, tasks and files too (row 11).
- A vendor receipt keeps its balance when an earlier entry is deleted. Today the balance on every later receipt
  of that vendor changes; adding or confirming an entry later does not change it.
- The account screens store no name when the name is left blank. Today they store the word "You"; the apps hide it.
- Website, small things seen on the photos of every page (2026-12-29):
  - On a phone the row of quick actions on Home is cut at the edge with no sign that it scrolls.
  - The field for a new department has no visible label, on Team and in the settings.
  - Money and Work have almost the same blue dot in the calendar.
  - Some titles end in "…" where the full text would fit.
  - The browser writes the file chooser's own words, so they follow the browser's language, not the app's.

## For the native reader

- Arabic, website: "assigned to you" uses the subject form (`youObj: 'أنت'`). Check the sentences it goes into.
- New on 2026-12-29, in Hindi, Tamil and Arabic: "Estimates not billed yet", "Given" and "Claimed" on a statement
  line, and the first sentence of the delete-account page.

## Fixed in the code since 2026-12-26

- Permission texts name Waves Business and say what is collected and why, in all four languages.
- AdMob is gone: package, ad places, consent form, SKAdNetwork ids and advertising data in the privacy
  manifest. A store build stops if any ad SDK comes back.
- The "invite a friend, both get 50 credits" reward is gone, with its screen, `/r/` links and texts: a business
  could never earn it. Inviting staff and clients is unchanged.
- The SMS reader is gone: package, patch, plugin and the drafts made from messages. A store build stops if an SMS
  or call log permission appears, in the config or in the merged Android manifest.
- Microsoft Clarity is gone, with its setting and the voice log that only fed it.
- A receipt or bill photo is stored and attached, and never sent to an AI service: the functions that could
  are still in `data/api.ts` but nothing calls them. `test/receiptAiConsent.test.ts` fails if something does,
  so consent has to come first. Cloud voice is not in this app: speech is recognised by the phone's own service.
- Settings, privacy, consent and plan texts talk about a business, and promise no receipt scans.
- The Waves App Store id, App Clip and signing certificates are no longer in this app or its site.
- The iCloud backup capability and the App Group are not requested, and the share, watch, widget and Siri
  extensions are gone: nothing for a business used them.
- Pro is not sold: this app would deliver almost nothing for it.
- Play signing reads its own property names, so the Waves key on the same computer is never used.
- Usage counts wait for a yes, asked once after the first sign-in, and a switch in Settings > Privacy stops them at
  once (Apple 5.1.1(ii)). The privacy, location and deletion texts say what the app does.

## Last scan

2026-12-29, on the frozen final candidate **d1c9480**. It replaces the provisional run on afdf0ef. The scanner was
not changed. The same scan on b575784, which only corrects the app name in texts, found the same; line numbers below are
from that commit.

- As the project is: **BLOCKED, 3 critical, 8 high, 3 medium. This run checks nothing for Apple.** The scanner looks
  for an iOS project folder, and since the share, watch and widget extensions were removed there is none in git.
- On a copy with the `Info.plist` from our Expo config added: **BLOCKED, 5 critical, 11 high, 5 medium.** Use
  this one. The extra high finding since the provisional run is `APPLE-ACCOUNT-DELETION-WEAK`, see the next section.

Each critical finding was then read by hand. "False alarm" is our reading of the code; the scanner still says
BLOCKED, and the last column is not settled until somebody looks.

| Critical finding                 | Scanner says                                                                             | Checked by hand (paths in `apps/business`)                                                                                                                                                                                                                                                                                                                                                                      | Only a build or an account can settle                                                                                                                     |
| -------------------------------- | ---------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `RN-PRIVACY-MANIFEST-MISSING`    | The app has native modules that need a manifest, and there is no `PrivacyInfo.xcprivacy` | **Open.** True for git: Expo writes the file at build time from `app.json:30`. It declares no tracking, four API types with reasons, and 18 collected data types                                                                                                                                                                                                                                                | The file is in the built IPA with that content. `.github/workflows/ios-build.yml:192` fails the build without it. Blocker 2                               |
| `APPLE-PRIVACY-MANIFEST-MISSING` | The same missing file, found by the Apple rule                                           | **Open.** Same cause as above                                                                                                                                                                                                                                                                                                                                                                                   | Each SDK in the IPA carries its own manifest where Apple wants one, and App Store Connect sends no warning after the upload. The privacy label must match |
| `GOOGLE-PERM-SMS-CALLLOG`        | An SMS or call log permission is declared                                                | **False alarm.** The only match is our own test, `test/storeBuildGuard.test.ts:97`. The config asks for none, and `app.config.ts:231` stops a store build that does                                                                                                                                                                                                                                             | No library adds one to the merged manifest of the AAB. `android-release.yml:183` fails the build if one does                                              |
| `GOOGLE-PLAY-BILLING`            | An outside payment service without Play Billing                                          | **False alarm.** The match is the word PayPal in a hint about how clients pay the business, `src/i18n/index.ts:4735` and the same line in hi, ta and ar. Digital goods go through the stores: `src/lib/purchases.ts:208` and `:247`. The purchase library brings Play Billing 9.1.0                                                                                                                             | The products exist in both stores, and buying and restoring work in the sandbox (row 9)                                                                   |
| `ANDROID-USER-DATA-DISCLOSURE`   | No clear notice before sensitive data is collected                                       | **False alarm.** The scanner wants a fixed phrase. `src/components/PermissionHost.tsx:14` explains before the system asks, with the texts at `src/i18n/index.ts:7395`: contacts (`ContactPicker.tsx:267`), location (`src/lib/location.ts:222`), camera and photos (`src/lib/image.ts:402`, `:409`), voice (`src/lib/micPermission.ts:21`). The invite scanner has its own ask screen (`ScannerCamera.tsx:374`) | Every sheet is seen on a phone before the system dialog; the voice sheet has not been. Google accepts the Data safety form, which must match the app      |

## Scanner findings that are not problems

| Finding                            | Why                                                                                                                                                                                              |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Social login without Apple         | Sign in with Apple is there: `usesAppleSignIn` in `app.json`                                                                                                                                     |
| No privacy policy                  | Linked from sign-in and the storage plans; blocker 5 is about the page itself                                                                                                                    |
| R8 off                             | On, through `expo-build-properties`                                                                                                                                                              |
| Overlay permission                 | `SYSTEM_ALERT_WINDOW` is in the blocked list                                                                                                                                                     |
| Permissions not checked before use | They are asked for at the moment of use                                                                                                                                                          |
| Advertising ID                     | No ad SDK is in the app. The scanner matches the line in `app.json` that blocks the `AD_ID` permission                                                                                           |
| Placeholder text                   | Only `example.com` hints inside input fields                                                                                                                                                     |
| "Coming soon"                      | A leftover string that no screen uses                                                                                                                                                            |
| Hard to cancel                     | The match is unrelated wording. The app opens the store's subscription page                                                                                                                      |
| Weak account deletion              | The scanner sees "delete account" and an email link in the same app. The link is support and invites. Deletion is a real screen, `src/app/settings/delete-account.tsx:92`, reached from Settings |
| Personal data in localStorage      | The match is two code comments. The app keeps its session in the secure store                                                                                                                    |

The medium findings (text size, haptics, touch sizes, restoring a login on a new Android phone) are quality
work, not reasons for refusal.

Account deletion is in the app (Settings). The web deletion page for this app is still to be published (blocker 5).

## To check in the consoles

- Apple: membership active, agreements accepted, app id, Sign in with Apple, 2026 age rating answers, EU trader status.
- Google: account verified, package name registered, Data safety, app access, content rating, ads
  declaration. A new personal account also needs a closed test with 12 testers for 14 days.
- Rules with dates soon, to check at submission: California age signals (from 2027-01-01), UK subscription
  rules (2027), Google Play's contacts and location policy for new Android versions (from 2027-01-27).
- Supabase: allow `wavesbusiness://auth` as a redirect URL.

## Before calling it clear

Run the scanner again on the final code, both ways (see "Last scan"), inspect the built IPA and AAB (manifest, permissions,
privacy manifest), and test on a real phone. Update the verdict here only when no blocker is left.
