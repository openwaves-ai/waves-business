# What only the owner can do

One list, in order. Written 2026-12-29. Nothing here was submitted, created or entered for you. How to build and what
each key is: [release.md](../release.md). What still blocks a release: [store-readiness.md](../store-readiness.md).

Menu names come from the public help pages, because nobody working on this could open the consoles. They can differ a
little. Times marked "store" are the stores' own; the others are left out.

## 1. Decide first

- [ ] **Who sells the app: you as a person, or a company?** Everything below depends on it. Recommended: **a company**.
  - Apple says apps in regulated fields or that need sensitive information should come from
    [a legal entity, not an individual (5.1.1(ix))](https://developer.apple.com/app-store/review/guidelines/).
    This app holds wages and bank details.
  - On Google, a personal account made after 13 November 2023 must first run a
    [closed test with 12 testers for 14 days in a row](https://support.google.com/googleplay/android-developer/answer/14151465).
    An organisation account does not.
  - A company needs a [D-U-N-S number](https://support.google.com/googleplay/android-developer/answer/13628312). It is
    free and can take up to 30 days (store), so ask for it first.
  - Google shows an organisation's name, address, phone and email in public. A personal account shows your name and
    country, and your full address if you earn money with it.
- [ ] **When does the business space leave Waves?** While both apps have it, Apple can call this one a duplicate (4.3).

## 2. Accounts and money

- [ ] **Apple Developer Program**: membership active and in the right name.
      [Enrol](https://developer.apple.com/programs/enroll/), 99 USD a year. A company also needs a website and someone
      with the authority to sign.
- [ ] **Apple agreements**: App Store Connect > Business. The Account Holder accepts the
      [Paid Apps Agreement](https://developer.apple.com/help/app-store-connect/manage-agreements/sign-and-update-agreements/),
      then adds [bank](https://developer.apple.com/help/app-store-connect/manage-banking-information/enter-banking-information/)
      and [tax](https://developer.apple.com/help/app-store-connect/manage-tax-information/provide-tax-information/) details.
      Without this no subscription can be sold or tested properly.
- [ ] **EU trader status**: App Store Connect > Business.
      [Traders](https://developer.apple.com/help/app-store-connect/manage-compliance-information/manage-european-union-digital-services-act-trader-requirements/)
      have an address, phone and email shown in the EU. Needs documents.
- [ ] **Google Play Console**: account verified (identity, phone, email), and a payments profile for payouts.
      [What is needed](https://support.google.com/googleplay/android-developer/answer/13628312).

## 3. Privacy policy and deletion page

- [ ] Fill in the placeholders in [privacy-policy-draft.md](privacy-policy-draft.md) and answer its list of unverified facts.
- [ ] Have a lawyer check it.
- [ ] Publish it as a normal web page that anyone can open, in the four languages of the app:
      `openwaves.ai/en/business/privacy`, and the same under `/hi/`, `/ta/` and `/ar/`.
- [ ] Publish a deletion page for Waves Business the same way, at `openwaves.ai/en/business/delete-account`. It must name
      the app, show both ways to delete (in the app: Settings > Delete account), explain deleting a business, and
      say what stays.
      [Google's rule](https://support.google.com/googleplay/android-developer/answer/13327111).
- [ ] Tell us when both are live. **No store build can be made before that**; one setting then switches the app over
      ("The policy and deletion pages" in release.md).
- [ ] Make sure the support address is read by somebody, and that the support page shows how to reach you.

## 4. Server and website

These change live systems, so each needs your clear yes. Others can carry them out.

- [ ] Approve the Waves repo change that brings the business tables and functions live, including the job that erases
      deleted businesses.
- [ ] Put `business.openwaves.ai` online, with the Android certificate set there, and tell us. **No store build can be
      made before that**: until then every invite link opens Waves, which cannot know a business. One setting then
      switches the app over ("Switching the link host" in release.md).
- [ ] Supabase > Authentication > URL Configuration: add `wavesbusiness://auth`.
- [ ] Create the update bucket: Cloudflare > R2 > `waves-business-ota`, with a public address of its own (Settings >
      Custom domains). Never use a Waves bucket.
- [ ] Make the **publishing key**: an R2 API token, Object Read & Write, for this bucket only. It goes to GitHub (part 6).
- [ ] Make the **reading key**: a second token, Object Read only, for this bucket only. Put it in Supabase > Edge Functions >
      Secrets with the account id and the bucket name: four names, in [ota.md](../ota.md), step 6.
- [ ] Approve deploying the function `business-ota`.
- [ ] Say whether nightly backups run, and in which region the database is. The policy needs both.

## 5. Create the app in both stores

- [ ] **Apple identifier**: developer.apple.com > Certificates, Identifiers & Profiles > Identifiers > new App ID
      `app.waves.business`, with Associated Domains, Push Notifications and Sign in with Apple.
- [ ] **Apple app**: App Store Connect > Apps > + >
      [New App](https://developer.apple.com/help/app-store-connect/create-an-app-record/add-a-new-app/). Needs the name,
      main language, that identifier and an SKU of your choice, for example `waves-business`.
- [ ] **Google app**: Play Console >
      [Create app](https://support.google.com/googleplay/android-developer/answer/9859152). Name, package
      `app.waves.business`, language, app, free, contact email, then accept the declarations and Play App Signing.
- [ ] Give the Play **app signing** fingerprint (Play Console > App integrity) to whoever sets up Firebase, Google Maps,
      Google sign-in and the website. Without it, sign-in and maps fail in the store version only.

## 6. Keys for the builds

- [ ] Make the Play upload key and the Apple certificate, profile and API key, following release.md. Keep a copy off this
      computer. **Never revoke an existing Apple certificate**: Waves may be using it.
- [ ] GitHub > the repository > Settings > Environments > `release`: add the secrets and the one variable listed in
      release.md. Enter them yourself and do not send them in a chat.

- [ ] **Save the update key.** Copy `.waves-business/ota/private-key.pem` from your user folder to your password manager or
      another safe place, today. If it is lost, updates stop until everybody installs a new store version.
- [ ] GitHub > the repository > Settings > Environments: make `ota-production` (you as required reviewer) and `ota-preview`,
      both for the branch `main` only. In each, four secrets and two variables; and one variable on the repository.
      The list is in [ota.md](../ota.md), "Set up once".
- [ ] **Notifications**, at expo.dev > your project `waves-business` > Project settings > Credentials: the Firebase service
      account key for Android and the Apple push key for iOS, for `app.waves.business`. How to make both:
      "Push notifications" in release.md.

## 7. Things to sell

Skip this for a first release without purchases, but then the buying screens and the price text must go too.

- [ ] Set your prices for one extra business a month and for extra storage. The product ids must be the ones in the code:
      `waves_company_slot_monthly`, `waves_company_storage_1gb`, `waves_company_storage_5gb`.
- [ ] Apple: the app > Monetization > Subscriptions
      ([help](https://developer.apple.com/help/app-store-connect/manage-subscriptions/offer-auto-renewable-subscriptions/)).
      The first subscription goes to review together with an app version.
- [ ] Google: Monetize with Play > Products > Subscriptions
      ([help](https://support.google.com/googleplay/android-developer/answer/140504)).
- [ ] RevenueCat: add this app for each store, separate from Waves, and connect the products.
- [ ] Buy, restore and cancel once in the test environment of each store.

## 8. Demo business and pictures

- [ ] Create the owner and the employee login and fill the demo business with made-up data, as listed in
      [review-notes.md](review-notes.md). Keep the passwords in your password manager.
- [ ] Screenshots of company screens only.
      [Apple](https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications/):
      1 to 10, large iPhone and 13 inch iPad.
      [Google](https://support.google.com/googleplay/android-developer/answer/9866151): 2 to 8 for phones, plus a
      1024 x 500 feature graphic. The 512 icon is ready.

## 9. First builds

- [ ] Before the store build, say yes to the `ota-fingerprint.yml` workflow on `main`, and have its two values recorded
      ([ota.md](../ota.md), step 7). Without them no update can be published for that version.
- [ ] Say yes to a store build of each kind (they run on GitHub).
- [ ] **Upload the first Android bundle by hand**: Play Console > Test and release > Testing > Internal testing > Create
      new release.
- [ ] Personal Google account only: start the closed test with 12 people, keep them in it for 14 days without a gap, then
      Dashboard > Apply for production access (store).
- [ ] Try the TestFlight build and the Play test build on real phones: sign in, mark attendance, pay wages, share a bill,
      open an invite link, delete a test account.

## 10. Forms

The answers are ready in [data-answers.md](data-answers.md) and [review-notes.md](review-notes.md); you confirm them,
because you are the one who signs.

- [ ] **Google**, Play Console > Monitor and improve > Policy and programs > App content: privacy policy, ads, app access,
      content rating, target audience, Data safety, financial features, government apps, health.
- [ ] **Google**, store listing: text from [play-listing.md](play-listing.md), category, contact details, pictures.
- [ ] **Apple**, the app > App Privacy: policy address, then the label.
- [ ] **Apple**, the app > App Information: category, age rating, content rights.
- [ ] **Apple**, the version page: text from [app-store-listing.md](app-store-listing.md), pictures, review contact, demo
      login and notes, export compliance.

## 11. Last check, then submit

- [ ] Every blocker in store-readiness.md is closed, and the compliance scan was run again on the final code.
- [ ] The demo login works from a phone that never used it, and the policy and deletion pages open.
- [ ] Google: send the release to review. Apple:
      [Add for Review, then Submit](https://developer.apple.com/help/app-store-connect/manage-submissions-to-app-review/submit-an-app/).
      Choose "release manually" the first time.

## Dates to keep in mind

| Date             | Rule                                                                                                                                                                                                  |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| In force now     | Google: new apps must [target API 36](https://support.google.com/googleplay/android-developer/answer/11926878). This app does                                                                         |
| In force now     | Google: package names belong to a [verified developer](https://developer.android.com/developer-verification). Creating the app in Play Console normally registers it                                  |
| 27 January 2027  | Google: new [contacts and location rules](https://support.google.com/googleplay/android-developer/answer/16909972). The extra declaration is for apps that target API 37, which this one does not yet |
| 15 February 2027 | Google: [memory and code optimisation](https://support.google.com/googleplay/android-developer/table/12921780) requirement. Not measured for this app                                                 |
| April 2027       | Apple: uploads need the [iOS 27 SDK](https://developer.apple.com/ios/submit/). The build workflow must move to Xcode 27                                                                               |

## What could not be checked

- Anything behind a login: account type and state, signed agreements, tax and bank status, existing certificates,
  Firebase, RevenueCat, Supabase, Cloudflare, GitHub secrets.
- Whether the name "Waves Business" is free in both stores.
- Tax rules for selling subscriptions from your country. Ask an accountant.
- Apple's news on age assurance of 23 December 2026 (headline only).
