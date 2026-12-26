# Store readiness

**Verdict (2026-12-26): blocked. Do not submit.**

Source: the compliance scanner run on the committed code of `apps/business`, then each finding read
by hand against the code. No store build was made, and nobody has checked the Apple, Google or
Firebase consoles, so account items are listed as open rather than failed.

## Blockers

| #   | Store | What is wrong                                                                                                                       | Fix                                                                            |
| --- | ----- | ----------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| 1   | Both  | No Firebase config (`google-services.json`, `GoogleService-Info.plist`) and no EAS project id, so there is no store build to submit | Register `app.waves.business` in Firebase, create the EAS project              |
| 2   | Apple | No privacy manifest is set in `app.json`. The app uses APIs that need a declared reason (Apple privacy manifest rule)               | Add `ios.privacyManifests`, then check the manifest inside the built IPA       |
| 3   | Both  | AdMob app ids are Google's test ids. A build without `ADMOB_ANDROID_APP_ID` and `ADMOB_IOS_APP_ID` ships test ads                   | Set real ids, or remove ads from this app                                      |
| 4   | Both  | Links use `app.wavs.co.in`, so an invite opens Waves (Apple 2.1, broken flow)                                                       | Put `business.openwaves.ai` online, then switch `app.json` and `lib/webUrl.ts` |
| 5   | Both  | Reviewers need a working login to a company with sample data (Apple 2.1, Play app access)                                           | Create a demo owner account and put it in the review notes                     |

## High risk

| #   | Store | What                                                                                                                                        | Fix                                                                         |
| --- | ----- | ------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| 6   | Apple | Same developer, shared code and shared accounts with Waves can read as a duplicate app (4.3)                                                | Own screenshots, wording and review notes that explain the company-only app |
| 7   | Both  | Permission texts still say "Waves" and describe groups and splitting bills (5.1.1)                                                          | Rewrite them for Business, naming what is really collected and why          |
| 8   | Both  | The linked privacy policy is written for Waves. It covers business spaces, but this app is not named and Microsoft Clarity is not mentioned | Name this app. Add Clarity, or remove the SDK if it will not be used        |
| 9   | Both  | Privacy labels and the Data safety form must match every SDK: AdMob, Firebase, Sentry, RevenueCat, Clarity, voice and AI services           | Fill them from the build's real behaviour, not from the Waves answers       |
| 10  | Apple | Voice asks for consent before sending data to AI services. The receipt path was not confirmed to do the same (5.1.2)                        | Test it on a device, add consent if missing                                 |

## Scanner findings that are not problems

| Finding                               | Why                                                                                                                |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| SMS permission declared               | `withSmsReader` is not registered in `app.json` and also needs `WAVES_SMS_READER=1`. Never set it for a Play build |
| External payment without Play Billing | Digital purchases use the stores through RevenueCat. UPI links pay people for real-world work                      |
| Anonymous or random chat              | The chat code is the assistant. There is no chat with strangers                                                    |
| No privacy policy                     | Linked from sign-in and the upgrade screen; the pages load                                                         |
| R8 off                                | On, through `expo-build-properties`                                                                                |
| Overlay permission                    | `SYSTEM_ALERT_WINDOW` is in the blocked list                                                                       |
| Placeholder text                      | Only `example.com` hints inside input fields                                                                       |
| "Coming soon"                         | A leftover string that no screen uses                                                                              |
| Hard to cancel                        | The match is unrelated wording. The app opens the store's subscription page                                        |

Account deletion is in the app (Settings), and the web deletion page loads.

## To check in the consoles

- Apple: membership active, agreements accepted, app id, app group, iCloud container, Sign in with
  Apple, 2026 age rating answers, EU trader status.
- Google: account verified, package name registered, Data safety, app access, content rating, ads
  declaration. A new personal account also needs a closed test with 12 testers for 14 days.
- Supabase: allow `wavesbusiness://auth` as a redirect URL.

## Before calling it clear

Run the scanner again on the final code, inspect the built IPA and AAB (manifest, permissions,
privacy manifest), and test on a real phone. Update the verdict here only when no blocker is left.
