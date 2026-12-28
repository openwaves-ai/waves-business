# Store readiness

**Verdict (2026-12-29): blocked. Do not submit.**

Source: the compliance scanner run on `apps/business` (it says BLOCKED: 6 critical, 9 high, 7 medium), then
each finding read by hand against the code. No store build has been made, no built IPA or AAB was
inspected, and nobody has checked the Apple, Google or Firebase consoles, so account items are listed as
open rather than failed. How to make a build and what it needs: [release.md](release.md).

## Blockers

| #   | Store | What is wrong                                                                                                                          | What is left to do                                                                           |
| --- | ----- | -------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| 1   | Both  | No Firebase config, no Android upload key, no Apple certificate or profile, and no store entries, so there is no store build to submit | Create them and fill in the secrets: list in [release.md](release.md)                        |
| 2   | Apple | The privacy manifest is now declared in `app.json`, but nobody has seen it inside a built IPA                                          | Make a build. `ios-build.yml` prints the manifest and fails without one                      |
| 3   | Both  | There are no AdMob ids for this app. A store build now stops instead of shipping Google's test ads                                     | Owner decides: remove ads (recommended) or create real ids                                   |
| 4   | Both  | Links still use `app.wavs.co.in`, so an invite opens Waves (Apple 2.1, broken flow). The host is now one setting, `link-host.json`     | Put `business.openwaves.ai` online, then follow "Switching the link host" in release.md      |
| 5   | Both  | Reviewers need a working login to a company with sample data (Apple 2.1, Play app access)                                              | Create a demo owner and a demo employee. The notes with placeholders are in [store/](store/) |
| 6   | Both  | The linked privacy policy does not name this app, and still has to match its SDKs (5.1.1, Data safety)                                 | Change the policy on openwaves.ai: name Waves Business, and what it collects about staff     |

## High risk

| #   | Store | What                                                                                                                                                            | State                                                                                                                              |
| --- | ----- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| 7   | Apple | Same developer, shared code and shared accounts with Waves can read as a duplicate app (4.3)                                                                    | Open. Wording and review notes are drafted. Company-only screenshots are still to make, and Waves still has its own business space |
| 8   | Both  | Privacy label and Data safety form must match every SDK                                                                                                         | Drafted from the code in [store/](store/). Check them against the built app and a network capture                                  |
| 9   | Both  | Staff details are entered by an employer, not by the person                                                                                                     | Open. The policy should say who is responsible for staff data (employer) and how an employee asks for a copy or removal            |
| 10  | Apple | Business spaces, extra storage and Pro are subscriptions; prices and terms must show before buying (3.1.2)                                                      | Not tested: no products exist for this app yet. Test buying and restoring in the sandbox                                           |
| 11  | Both  | Push notifications from the server do not arrive: there is no Expo project, and the server sends through Expo                                                   | Open, owner decides. The app says so honestly and does not crash. Two ways out: "Push notifications" in [release.md](release.md)   |
| 12  | Both  | "Invite a friend, you both get 50 credits" cannot come true here: the server pays after a shared Waves expense, and company entries are stored apart from those | Open, owner decides: hide the invite reward in this app (`useReferralsLive.ts`), or let a company entry count, in the Waves repo   |

## Fixed in the code since 2026-12-26

- Permission texts name Waves Business and say what is collected and why, in all four languages.
- Microsoft Clarity is gone, with its setting and the voice log that only fed it.
- A receipt or bill photo is stored and attached, and never sent to an AI service: the functions that could
  are still in `data/api.ts` but nothing calls them. `test/receiptAiConsent.test.ts` fails if something does,
  so consent has to come first. Voice already asks, and names the services.
- Settings, privacy, consent and plan texts talk about a business, and promise no receipt scans.
- The Waves App Store id, App Clip and signing certificates are no longer in this app or its site.
- The iCloud backup capability is not requested: no screen used it.
- Play signing reads its own property names, so the Waves key on the same computer is never used.

## Scanner findings that are not problems

| Finding                                          | Why                                                                                                                                      |
| ------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------- |
| No `PrivacyInfo.xcprivacy` (2 critical)          | The scanner looks for the file. Expo writes it from `ios.privacyManifests` at build time. Still blocker 2 until seen in an IPA           |
| SMS permission declared (critical)               | `withSmsReader` is not registered in `app.json` and also needs `WAVES_SMS_READER=1`. Never set it. The unused SMS package can be removed |
| External payment without Play Billing (critical) | Digital purchases use the stores through RevenueCat. UPI codes pay people for real-world work                                            |
| Anonymous or random chat (critical)              | The chat code is the assistant. There is no chat with strangers                                                                          |
| No prominent disclosure (critical)               | A screen explains contacts, location, microphone, camera and photos before the system asks, and voice has its own consent                |
| No privacy policy                                | Linked from sign-in and the upgrade screen; the pages load (see blocker 6 for the content)                                               |
| R8 off                                           | On, through `expo-build-properties`                                                                                                      |
| Overlay permission                               | `SYSTEM_ALERT_WINDOW` is in the blocked list                                                                                             |
| Permissions not checked before use               | They are asked for at the moment of use                                                                                                  |
| Advertising ID                                   | Comes from AdMob: goes away with ads, otherwise it must be declared                                                                      |
| Placeholder text                                 | Only `example.com` hints inside input fields                                                                                             |
| "Coming soon"                                    | A leftover string that no screen uses                                                                                                    |
| Hard to cancel                                   | The match is unrelated wording. The app opens the store's subscription page                                                              |
| Personal data in localStorage                    | The match is two code comments. The app keeps its session in the secure store                                                            |

The medium findings (text size, haptics, touch sizes, restoring a login on a new Android phone) are quality
work, not reasons for refusal.

Account deletion is in the app (Settings), and the web deletion page loads.

## To check in the consoles

- Apple: membership active, agreements accepted, app id, app group, Sign in with Apple, 2026 age rating answers, EU trader status.
- Google: account verified, package name registered, Data safety, app access, content rating, ads
  declaration. A new personal account also needs a closed test with 12 testers for 14 days.
- Rules with dates soon, to check at submission: California age signals (from 2027-01-01), UK subscription
  rules (2027), Google Play's contacts and location policy for new Android versions (from 2027-01-27).
- Supabase: allow `wavesbusiness://auth` as a redirect URL.

## Before calling it clear

Run the scanner again on the final code, inspect the built IPA and AAB (manifest, permissions,
privacy manifest), and test on a real phone. Update the verdict here only when no blocker is left.
