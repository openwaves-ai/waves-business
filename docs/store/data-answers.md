# Answers for the store forms

Privacy, age and finance questions for both stores, written 2026-12-29 for `release/1.0-candidate` (06becc6).
Nothing here has been entered anywhere. The same facts must stay true in three places: this file, the privacy
manifest in `apps/business/app.json`, and [privacy-policy-draft.md](privacy-policy-draft.md).

**Not checked on a built app.** Before sending the forms, look at the merged manifest of the real AAB, the privacy
manifest inside the real IPA, and the network traffic of one session. An SDK can add something the code does not show.

## The answers side by side

Nothing is used for tracking or ads, and nothing is "shared" in Google's sense (companies that work for us, and
transfers the person asks for, [do not count](https://support.google.com/googleplay/android-developer/answer/10787469)).
On Apple's form everything is **linked to the person**.

| What we hold                                | Google type                          | Can people refuse? | Apple type                    | Purpose                              |
| ------------------------------------------- | ------------------------------------ | ------------------ | ----------------------------- | ------------------------------------ |
| Name                                        | Name                                 | No                 | Name                          | App functionality                    |
| Email                                       | Email address                        | No (see 1)         | Email Address                 | App functionality                    |
| Phone                                       | Phone number                         | Yes                | Phone Number                  | App functionality                    |
| Address of a person, client or business     | Address                              | Yes                | Physical Address              | App functionality                    |
| Account ID                                  | User IDs                             | No                 | User ID                       | App functionality, analytics         |
| Birthday, day and month                     | Other info                           | Yes                | Other User Content            | App functionality                    |
| UPI ID, bank account                        | User payment info                    | Yes                | Payment Info                  | App functionality                    |
| Store subscriptions                         | Purchase history                     | Yes                | Purchase History              | App functionality                    |
| Wages, advances, bills, dues, expenses      | Other financial info                 | Yes                | Other Financial Info          | App functionality                    |
| Place on a claim                            | Approximate and precise location (2) | Yes                | Precise Location              | App functionality                    |
| Receipts, work photos, logo, profile photo  | Photos                               | Yes                | Photos or Videos              | App functionality                    |
| Documents                                   | Files and docs                       | Yes                | Other User Content            | App functionality                    |
| People picked from the address book         | Contacts                             | Yes                | Contacts                      | App functionality                    |
| Attendance, leave, tasks, notes, complaints | Other user-generated content         | Yes                | Other User Content            | App functionality                    |
| Messages to our support                     | Other user-generated content         | Yes                | Customer Support              | App functionality                    |
| Screens opened, a few actions               | App interactions                     | Yes (see 4)        | Product Interaction           | Analytics                            |
| Crash reports                               | Crash logs                           | No                 | Crash Data                    | See 3                                |
| Speed and other fault data                  | Diagnostics                          | No                 | Performance, Other Diagnostic | See 3                                |
| Install ID, push token, signed-in devices   | Device or other IDs                  | No                 | Device ID                     | App functionality, analytics (see 4) |

1. Somebody can sign up with a phone number and no email. Google calls a type optional only if every user can refuse
   it. Leaving email as required is the careful answer.
2. The place is not kept on our servers. The map service sees the area shown, so "yes" is the careful answer. If the
   map picker leaves the claim screen, take location out of both forms, the manifest and the policy.
3. The two forms differ here on purpose. The Play table in [play-listing.md](play-listing.md) says "Analytics"; Apple's label and the
   manifest say "App functionality". On Google's list, finding faults belongs under Analytics; on
   [Apple's](https://developer.apple.com/app-store/app-privacy-details/), "minimize app crashes" is App functionality.
   Both answers are right, each in its own form.
4. Counts are made only after a yes, and the switch in Settings > Privacy stops them, so the answer to "can people
   refuse" is yes. The install ID travels with those counts, which is why Device ID also has the analytics purpose; the
   manifest says the same. The ID itself stays required, because signed-in devices need one.

**Not collected:** recordings of the voice, health data, SMS, call log, calendar, web history, installed apps, race,
religion, politics, credit score, emails in a mailbox, advertising ID.

One thing to think about: a leave reason is free text and "sick" is a kind of leave. We treat it as user content, not
as health data. Ask the lawyer whether that is enough.

### Google's other Data safety questions

| Question                                   | Answer                                                                                                 |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------ |
| Does the app collect or share data?        | Yes, collects                                                                                          |
| Is all of it encrypted in transit?         | Yes                                                                                                    |
| How do people make an account?             | Username and password; username and other authentication (one-time code); OAuth (Google, Apple)        |
| Can people ask for deletion of their data? | Yes. Link to the deletion page, `https://openwaves.ai/en/business/delete-account`, **once it is live** |
| Deletion of some data without the account  | No, unless the page explains how to do it                                                              |
| Processed ephemerally                      | No for every type                                                                                      |
| Independent security review                | No                                                                                                     |

Google's page asks the deletion link to
[name the app or developer, show the steps, and say what is kept](https://support.google.com/googleplay/android-developer/answer/13327111).
The page that is live today, `/en/delete-account`, is only about Waves.

## Age rating

### Apple

Questions from [Apple's definitions](https://developer.apple.com/help/app-store-connect/reference/app-information/age-ratings-values-and-definitions/).

| Question                                                     | Answer | Why                                                                                                                                         |
| ------------------------------------------------------------ | ------ | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Parental controls, age assurance                             | No     | The app has neither                                                                                                                         |
| Unrestricted web access                                      | No     | Links open in the browser, there is no browser inside                                                                                       |
| User-generated content                                       | No     | Apple means **broad** distribution. What people add stays inside one invited business                                                       |
| Social media                                                 | No     | No feed, no public profiles                                                                                                                 |
| Messaging and chat                                           | Yes    | Not a chat, but colleagues can comment on work, and Apple's words cover people who "directly communicate". Yes is careful and still fits 4+ |
| Shared location                                              | No     | No sharing of where anyone is. A place in a claim PDF is text about an expense                                                              |
| Advertising                                                  | No     | No ad SDK                                                                                                                                   |
| Bad language, violence, sex, drugs, horror, medical, weapons | None   | None of it is in the app                                                                                                                    |
| Gambling, contests, loot boxes                               | None   |                                                                                                                                             |

Expected result: **4+**. The service is for adults, so consider choosing a higher rating (18+) by hand, which matches
the policy and Google's target audience. That is the owner's choice. This replaces the short age rating text in
[app-store-listing.md](app-store-listing.md), which says "yes" to user-generated content.

### Google (IARC questionnaire)

| Question                                  | Answer                                                                             |
| ----------------------------------------- | ---------------------------------------------------------------------------------- |
| Category                                  | Utility, productivity, communication or other                                      |
| Violence, sexuality, language, substances | No                                                                                 |
| Can users interact or exchange content?   | Yes: comments, tasks and files, only inside a business they were invited to        |
| Does it share location with other users?  | No: no live or automatic sharing. (The listing draft said a place can be attached) |
| Digital purchases                         | Yes                                                                                |
| Gambling, simulated gambling              | No                                                                                 |

The exact wording of the questionnaire is only visible in the console. Target audience: **18 and over**. Appeals to
children: no.

## Google's financial features declaration

[Every app must fill this in](https://support.google.com/googleplay/android-developer/answer/13849271), also apps on a
closed test.

**Answer: "My app doesn't provide any financial features."**

| Feature on Google's list                  | Why it does not apply                                                                                                |
| ----------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| Loans, lines of credit, buy now pay later | None                                                                                                                 |
| Earned wage advances                      | An employer can write down an advance it paid. The app does not offer, fund or arrange one                           |
| Money transfer, mobile payments, wallets  | The app moves and holds no money. A UPI code on a bill is made from the business's own ID and is paid in another app |
| Banking, investing, crypto, insurance     | None                                                                                                                 |

Two things could change this answer: paying wages or vendors from inside the app, or any advance offered by us or a
partner. The word "advance" in the app may still lead to a question from Google; the row above is the answer.

## Other declarations

| Question                          | Answer                                                                                                                 |
| --------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Ads (Google)                      | No                                                                                                                     |
| Advertising ID (Google)           | No. Check that `AD_ID` is missing from the merged manifest                                                             |
| Government, health, news (Google) | No                                                                                                                     |
| Export compliance (Apple)         | Only standard encryption; `ITSAppUsesNonExemptEncryption` is `false`. The account holder is the one who answers for it |
| Content rights (Apple)            | Shows map tiles from Google, Apple or OpenStreetMap, under their terms. The owner decides on the wording               |
| EU trader status (Apple)          | The owner must declare it. Selling subscriptions in the EU normally makes the seller a trader: ask the lawyer          |

## Not checked

- Both consoles. Form wording can differ from the public help pages used here.
- What the SDKs send in a built app (Sentry, RevenueCat, Firebase, Google Maps).
- Apple's news of 23 December 2026 on age assurance: only the headline was seen. Google's page on
  [US state age laws](https://support.google.com/googleplay/android-developer/answer/16569691) leaves it to the
  developer to decide whether they apply. Ask the lawyer about both.
