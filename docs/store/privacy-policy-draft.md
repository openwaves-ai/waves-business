# Privacy policy for Waves Business: draft

> **DRAFT. Not legal advice, not published, not approved.** Written on 2026-12-29 from the code, for the
> owner to correct and a lawyer to check. Everything in `<ANGLE BRACKETS>` is for the owner to fill in.

Checked against the app at `release/1.0-candidate` (06becc6) and the server at `feat/business-functions`
(eec01982c, Waves repo), which is **not live yet**. If either changes, check the draft again. The evidence and
the facts nobody could verify are at the end; do not publish those parts.

**Why this app needs its own page.** The policy the app links to today (`openwaves.ai/en/privacy`) is the
Waves policy. It describes ads, AdMob, text messages, bank statements, session recordings and cloud voice.
Waves Business has none of those, and the page never names it. Google wants a policy that
[applies specifically to the app](https://support.google.com/googleplay/android-developer/answer/9859455).
The app expects it at `https://openwaves.ai/en/business/privacy` and the deletion page at
`https://openwaves.ai/en/business/delete-account`, each also under `/hi/`, `/ta/` and `/ar/`. Both addresses are in
`apps/business/link-host.json`. A store build stops until they are live; see "The policy and deletion pages" in
[release.md](../release.md).

---

## The policy text

### Waves Business privacy policy

Last updated: `<DATE>`

Waves Business helps a business keep its attendance, wages, tasks, clients, bills and vendors. This page says
what we hold, why, who else handles it, how long we keep it, and how to have it removed.

#### Who is responsible

Waves Business is run by `<LEGAL NAME>`, `<ADDRESS>`, `<COUNTRY>` ("we").

There are two kinds of information, and a different party decides about each:

- **Your account** (your name, sign-in, settings and purchases): we are responsible.
- **The records of a business** (its staff, attendance, wages, clients, vendors, bills, files): the business
  that enters them decides what to record and why. We store and process them for that business.

#### If your employer added you

Your employer can create a record about you before you have an account, and even if you never open one. It can
hold your name, phone number or email, employee number, department and manager, joining date, birthday (day and
month, no year), pay rates, attendance, hours, leave and the reason for it, wages, advances, deductions,
expenses, tasks and notes.

Your employer is responsible for having the right to record this, and for telling you about it. If you want a
copy, a correction or a removal, **ask your employer first**. You can also write to us at `<PRIVACY EMAIL>`; we
will pass the request to the business and help it answer.

We do not track where staff are. Marking attendance does not record a location, a photo or a fingerprint.

#### What we hold

| What                    | Details                                                                                                                                                                                                                                              |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Account                 | Name, email address or phone number, photo, country, language, and, if you add them, a postal address and a payment ID such as a UPI ID                                                                                                              |
| Staff records           | As listed above                                                                                                                                                                                                                                      |
| Clients and enquiries   | Name, company, phone, email, address, what they need, notes, follow-ups, complaints, estimates, bills and payments                                                                                                                                   |
| Vendors                 | Name, phone, email, address, tax numbers, bank account or UPI ID, orders, goods received, bills and payments                                                                                                                                         |
| The business            | Name, logo, address, phone, email, tax numbers, bank account or UPI ID                                                                                                                                                                               |
| Money records           | Expenses, claims, budgets, wages, bills and payments that people type in. We never see a card number or a bank login                                                                                                                                 |
| Photos and files        | Receipts, bills, work photos, logos, profile photos and documents that you add. Photos are made smaller and lose their location data first                                                                                                           |
| Purchases               | Which subscription or storage plan was bought and whether it is active, from the App Store or Google Play. Never your card                                                                                                                           |
| Devices                 | A random ID for each install, the phone model, app version and last use, so you can see and sign out your devices                                                                                                                                    |
| Notifications           | A push token, if you allow notifications                                                                                                                                                                                                             |
| How the app is used     | **Only if you agree.** The install, the start of a sign-up, the names of the screens opened, a few actions such as "business created", and how the speech service performed, with your account and a random install ID. Never what you typed or said |
| Faults                  | Crash and performance reports, tied to your account ID, with emails, phone numbers and payment IDs taken out before they leave the phone                                                                                                             |
| Feedback and complaints | What you write to us, with the app version and kind of phone                                                                                                                                                                                         |

The app asks about usage counts once, after the first sign-in. Nothing is counted before a yes. The switch in Settings,
under Privacy, turns it on or off at any time, at once. With a yes, Android also tells us which link or campaign the
install came from, if there was one. To stop abuse, the server keeps a scrambled form of the internet address for about
two days. Crash reports are separate and cannot be turned off in the app.

#### Permissions, only when you use the feature

- **Contacts.** The app reads your contacts on the phone so you can pick a person. Only the people you pick are
  sent to us: name, phone number or email. The rest of the address book stays on the phone.
- **Microphone and speech.** When you tap the microphone, the phone's own speech service (from Google, Apple or
  the maker of the phone) turns your words into text. That service may use the internet and has its own policy.
  We receive the entry you save. We never receive a recording.
- **Camera and photos.** To photograph a receipt, a bill or work, add a logo or picture, or scan an invite code.
  Only a photo you save is uploaded.
- **Location, only while the app is open.** Used in one place: when you make an expense claim and tap to add a
  place on a map. The place goes into the claim document on your phone and is not saved in the business's
  records. To draw the map and name the place, the map service sees the area.
- **Fingerprint or face.** To unlock the app. The phone checks it; we receive only yes or no.
- **Notifications.** To tell you about approvals, tasks and reminders. Each kind can be turned off.

You can refuse any of these and type the information instead.

#### What we use it for

To run the app, keep each business's records in step between its people, sign you in, keep accounts safe, send
messages you asked for, provide what was bought, find faults, and see which parts of the app are used.

We show no ads. We do not sell your data. We do not use it to follow you across other apps or websites.
**We do not send your voice, photos, bills or records to an AI service.** The only exception is one you choose:
see "AI assistants you connect".

#### Who can see a business's records

People in the business, by role. Owners see everything. Managers see their team and the areas opened to them.
Employees see their own attendance, leave, tasks, claims and pay. A vendor who is given a login sees what
concerns that vendor. The owner can add, change and remove people. A few people in our own team can reach the
data when it is needed to run or repair the service, or to act on a complaint about a business.

#### Who handles it for us

| Service                                   | What for                                                                              |
| ----------------------------------------- | ------------------------------------------------------------------------------------- |
| Supabase                                  | Database, sign-in and server functions                                                |
| Cloudflare                                | Storage of photos and files, and encrypted backups                                    |
| `<HOST OF THE WEB APP>`                   | The website version of Waves Business                                                 |
| Google Firebase                           | Sign-in codes by phone, and a check that a request comes from the real app            |
| Twilio                                    | Sign-in codes by text message or WhatsApp                                             |
| Resend                                    | Email, such as sign-in codes                                                          |
| Google and Apple sign-in                  | If you choose to sign in with them                                                    |
| Expo, Google and Apple push               | Notifications                                                                         |
| Google Play, App Store and RevenueCat     | Purchases. RevenueCat receives your account ID and the ID of the business you buy for |
| Sentry                                    | Crash and performance reports                                                         |
| Google Maps, Apple Maps and OpenStreetMap | The map, only when you add a place to a claim                                         |

They may use the data only to do this work for us. Some of them have servers outside your country. Our database
is in `<REGION>`. Where the law asks for a safeguard for that, we use `<SAFEGUARD, FOR THE LAWYER>`.

#### AI assistants you connect

You can connect an AI assistant of your choice to one business. Nothing is connected until you agree on a
screen that names the assistant, and an owner can turn this off for the whole business. The assistant can then
read and add what you can in that business, and its provider handles what it reads under its own policy.
Disconnect it at any time in Settings.

#### One sign-in with the Waves app

Waves Business and Waves, our app for personal money, share one sign-in. Business records and personal records
are kept apart, and your employer cannot see what you do in Waves. **Deleting your account in one app deletes
it in both.**

#### How long we keep it

- **Business records** stay as long as the business exists.
- **A deleted business** disappears for everyone at once and is erased for good about 30 days later, with its
  staff, clients, bills and files. Only an owner can delete a business.
- **Your account** stays until you delete it.
- **Encrypted backups** can hold deleted data for up to about `<12 MONTHS>` before they are replaced.
- **Crash reports** are kept for `<90 DAYS>`, and email delivery logs for up to `<ONE YEAR>`.

#### Deleting your account

In the app: **Settings > Delete account**. Without the app: `<DELETION PAGE>`, or write to `<PRIVACY EMAIL>` from
the address of the account.

This removes your name, photo, contact details, payment ID, settings, devices, notifications, purchases record
and sign-in, at once, in this app and in Waves. It cannot be undone. It does not cancel a store subscription: do
that in the App Store or Google Play. If you are the only owner of a business that still has other people in it,
first make someone else an owner or delete the business.

**What stays:**

- What you added to a business (entries, attendance, bills, notes, photos, files), because it is that business's
  record. You are shown there as "Former member".
- What the business itself typed about you, such as a staff record. Ask the business to remove it.
- Messages and activity already written for other people, which can still show the name you had.
- The reason for leaving, if you gave one, without a link to you.
- App use counts, without a link to your account.
- The store's messages about your subscriptions, which record what was bought and when.
- Scrambled codes made from your email, phone number and device, kept so that free trials and monthly limits cannot be
  restarted by making a new account. They cannot be turned back into your details.
- A complaint about a business, and what we did about it, even after that business is gone.

#### Your rights

You can export your records and correct your details in the app at any time. Depending on where you live, you can
also ask us for access, correction, deletion, a copy to take elsewhere, or to stop a use, and you can complain to
your data protection authority. Write to `<PRIVACY EMAIL>`; we answer within `<DAYS, FOR THE LAWYER>`. For
records that a business keeps about you, ask the business first.

`<FOR THE LAWYER: the wording for India's Digital Personal Data Protection Act, GDPR and UK GDPR, the UAE, and
California, plus a named grievance contact if one is needed.>`

#### Safety

Data is encrypted on its way to us and stored encrypted by our providers. The database itself checks what each
person may read. The copy on your phone is locked with a key kept by the phone and is removed when you sign out;
settings and photos still waiting to be sent are not covered by that lock. A business can ask everyone for
two-step login. Our servers can read business records in order to run the app: this is not end-to-end encryption.

#### Children

Waves Business is a work tool for people aged 18 and over. It is not meant for children, and we do not
knowingly let them open an account. If a business employs someone under 18, it needs whatever permission the
law asks for before recording them. If a child has an account, write to us and we will remove it.

#### Changes and contact

If this policy changes in an important way we will say so in the app before the change starts.

Questions, requests and complaints: `<PRIVACY EMAIL>`, `<LEGAL NAME>`, `<POSTAL ADDRESS>`.

---

## Evidence (do not publish)

App paths are under `apps/business/src/`. Migrations are in the Waves repo, `packages/db/prisma/migrations/`.

| Statement                                                               | Where it was checked                                                                                                                       |
| ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Staff fields; birthday without a year; no location, photo or biometric  | `business.group_members`, `company_member_dates`, `company_attendance`, `company_leave` in `20270501090000_business_schema`                |
| Client, vendor and business fields, including bank account, UPI and PAN | `company_clients`, `company_vendor_details`, `company_details_secure` in the same file                                                     |
| A place is used only for a claim, and kept only on the phone            | `app/group/[id]/company-claim.tsx` (held in screen state), `components/LocationPickerSheet.tsx`; no location column in the business schema |
| Speech stays with the phone's service; no cloud voice, no AI call       | `components/VoiceCapture.tsx`, `app/voice.tsx`; no app code calls an AI function (all `invoke(` calls read)                                |
| Only picked contacts are sent                                           | `components/ContactPicker.tsx`                                                                                                             |
| Photos lose their location data                                         | `lib/image.ts`                                                                                                                             |
| App use counts wait for a yes, are kept per account, and stop at once   | `lib/usageConsent.ts`, `lib/events.ts`, `lib/firstRunAsks.ts`; `test/usageConsent.test.ts`                                                 |
| Crash reports: account ID attached, details scrubbed, no screenshots    | `lib/observability.ts`, `packages/core/src/observability/scrub.ts`                                                                         |
| RevenueCat gets the account ID and the business ID                      | `lib/purchases.ts`                                                                                                                         |
| Account deletion: detach, blank, delete the profile, delete the sign-in | `waves_delete_my_account`, `waves_company_storage_profile_cleanup`; `supabase/functions/account-delete`                                    |
| The last owner is stopped                                               | `waves_company_owner_erase_guard`; `app/settings/delete-account.tsx`                                                                       |
| A deleted business is erased after 30 days                              | `waves_purge_deleted_groups`, scheduled in `20270502090000_business_jobs`                                                                  |
| Complaints and the moderation log outlive the business                  | `20270424090000_purge_deleted_companies` (header comment)                                                                                  |
| Scrambled identity codes outlive the account                            | `20261022090000_durable_identity_and_usage`                                                                                                |
| Backups: 14 daily, 8 weekly, 12 monthly, encrypted                      | `docs/ops/db-backups.md` in the Waves repo                                                                                                 |
| Connected assistants: one business, owner's switch                      | `waves_company_agent_gate`; `apps/agent-mcp/README.md`                                                                                     |

## Facts nobody could verify from the code

The owner or the consoles must answer these before the policy is published.

1. The legal name, address and form of the operator, and whether a grievance officer or a representative is needed.
2. Whether the business server functions, the 30-day erase and the file clean-up run on the live server. They are
   on a branch, and the file clean-up job is set up by hand.
3. Whether the nightly backups run, and whether old ones are really removed. If yes, "up to 12 months" is right.
4. The region of the live database. One comment in the Waves repo says it moved to Mumbai in September 2026.
5. The region and settings of Cloudflare, Sentry, Resend, Twilio, Firebase and RevenueCat, and whether a data
   processing agreement is signed with each. Also that each one stores the data encrypted, as the draft says.
6. Crash reports for 90 days and email logs for up to a year. Both come from the Waves policy, not from code.
7. Where the web app will be hosted. (Push goes through Expo: decided on 2026-12-29.)
8. Whether the phone's speech service sends sound to Google or Apple. It depends on the phone and its settings;
   the app does not force on-phone recognition.
9. Who in the team can open live data, and whether that is logged.
10. How long the scrambled identity codes, app use counts, feedback and complaints are kept. **No code ever
    deletes them.** A lawyer will probably want a limit.
11. Whether removing an employee's own record on request is possible in practice. The app has no "erase this
    person" for a former employee with history; only deleting the business erases it.
12. Exactly which details of colleagues an employee can read. The server work on pay rates is still open.
13. Whether "Former member" is always shown. If the employer typed the name on the staff record, account deletion
    blanks it, but a name inside a note, a task or a PDF stays.
14. That nobody under 18 signs up. The app does not ask for an age.

## The app's own text

Settings > Privacy and the deletion screen were rewritten on 2026-12-29, in four languages, to say the same as this
draft: counts only after a yes, what a crash report holds, a place only on a claim document, and what outlives a
deleted account. Three things to know:

- **"Up to about 12 months" for backups is a promise in the app now.** It follows the backup plan in the Waves repo. If
  the live backups differ, change the text here and in the app.
- Hindi, Tamil and Arabic were not read by a native speaker.
- The web app's privacy page has the new text in all four languages, including who handles the data and what the
  export leaves out. It does not name the host of the web app.
