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
| 10  | Both  | Push notifications from the server do not arrive: there is no Expo project, and the server sends through Expo                     | Open, owner decides. The app says so honestly and does not crash. Two ways out: "Push notifications" in [release.md](release.md)                                                                                                                                      |
| 11  | Both  | The export is not complete: the server's file leaves out attendance, clients, estimates and client bills, orders, tasks and files | The words are corrected in both apps, in four languages, and a test keeps them so. Checked against `business-export-data` (Waves branch `feat/business-functions`, ba1921647). Widening the file is a later feature: add those tables to JSON first, then CSV and PDF |

## Later features

- The account export holds attendance, clients, estimates and client bills, orders, tasks and files too (row 11).
- A vendor receipt keeps its balance when an earlier entry is deleted. Today the balance on every later receipt
  of that vendor changes; adding or confirming an entry later does not change it.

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

2026-12-29, **provisional**: `release/1.0-candidate` was not complete, so this ran on a trial merge of it (afdf0ef)
with `fix/store-privacy`, `fix/web-privacy-text`, `fix/print-rtl` and `fix/web-e2e`. Run it again once all of them
are in.

- As the project is: **BLOCKED, 3 critical, 8 high, 3 medium. This run checks nothing for Apple.** The scanner looks
  for an iOS project folder, and since the share, watch and widget extensions were removed there is none in git.
- On a copy with the `Info.plist` from our Expo config added: **BLOCKED, 5 critical, 10 high, 5 medium.** Use
  this one. The scanner itself was not changed.

| Critical finding                                                | Verdict                   | Evidence (paths in `apps/business`)                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| --------------------------------------------------------------- | ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `RN-PRIVACY-MANIFEST-MISSING`, `APPLE-PRIVACY-MANIFEST-MISSING` | Open until seen in an IPA | Expo writes the file from `app.json:30`, so it is not in git. The iOS build fails without it (`.github/workflows/ios-build.yml:190`). Blocker 2                                                                                                                                                                                                                                                                                                                                 |
| `GOOGLE-PERM-SMS-CALLLOG`                                       | False alarm               | The only match is our own test, `test/storeBuildGuard.test.ts:94`. `app.config.ts:231` stops a store build that asks for one                                                                                                                                                                                                                                                                                                                                                    |
| `GOOGLE-PLAY-BILLING`                                           | False alarm               | The match is the word PayPal in a hint about how clients pay the business, `src/i18n/index.ts:4707` and the same line in hi, ta and ar. Digital goods go through the stores: `src/lib/purchases.ts:207` and `:246`                                                                                                                                                                                                                                                              |
| `ANDROID-USER-DATA-DISCLOSURE`                                  | False alarm               | The scanner wants a fixed phrase. `src/components/PermissionHost.tsx:14` explains before the system asks, with the texts at `src/i18n/index.ts:7374`: contacts (`ContactPicker.tsx:267`), location (`src/lib/location.ts:222`), camera and photos (`src/lib/image.ts:402`, `:409`). The invite scanner has its own ask screen (`ScannerCamera.tsx:375`). The voice screen shows the same sheet first (`VoiceCapture.tsx`, `test/micExplainer.test.ts`); not yet seen on a phone |

## Scanner findings that are not problems

| Finding                            | Why                                                                                                    |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------ |
| Social login without Apple         | Sign in with Apple is there: `usesAppleSignIn` in `app.json`                                           |
| No privacy policy                  | Linked from sign-in and the storage plans; blocker 5 is about the page itself                          |
| R8 off                             | On, through `expo-build-properties`                                                                    |
| Overlay permission                 | `SYSTEM_ALERT_WINDOW` is in the blocked list                                                           |
| Permissions not checked before use | They are asked for at the moment of use                                                                |
| Advertising ID                     | No ad SDK is in the app. The scanner matches the line in `app.json` that blocks the `AD_ID` permission |
| Placeholder text                   | Only `example.com` hints inside input fields                                                           |
| "Coming soon"                      | A leftover string that no screen uses                                                                  |
| Hard to cancel                     | The match is unrelated wording. The app opens the store's subscription page                            |
| Personal data in localStorage      | The match is two code comments. The app keeps its session in the secure store                          |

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
