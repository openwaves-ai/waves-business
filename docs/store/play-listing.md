# Play Console: the text and the answers

Draft for **Waves Business** (`app.waves.business`), read from the code on 2026-12-29. Not submitted.
[store-readiness.md](../store-readiness.md) says what still blocks it; how a build is made is in
[release.md](../release.md).

**Two answers depend on an open decision: whether this app keeps ads.** Rows marked _ads_ apply only
if it does. The recommendation is to remove them.

## Store listing

### App name (30 characters max)

```
Waves Business: Staff & Bills
```

### Short description (80 characters max)

```
Attendance, wages, tasks, clients, bills and vendors for your team, in one app.
```

### Full description (4000 characters max)

```
Waves Business is for the owner of a small team: a shop, a clinic, a workshop, a contractor. It keeps attendance, wages, tasks, clients, bills and vendors on one phone, and gives each person on the team a view of their own.

STAFF, ATTENDANCE AND LEAVE
• Mark the day for one person or the whole team: present, half day, absent or on leave
• See attendance by day, week or month
• Leave requests, holidays, birthdays and a team calendar
• Departments, joining dates and employee IDs

WAGES WITHOUT THE NOTEBOOK
• Wages worked out from the days or hours marked
• Advances, allowances and part payments, with what is still due
• Share a payslip, or export a statement for each person

DAILY WORK
• Give a task to a person, with a site, a due time and a priority
• See what is open, late, blocked or done
• Export task reports as PDF or Excel

CLIENTS AND BILLS
• Enquiries, clients, notes and follow-up reminders
• Estimates and bills you can share, and an estimate becomes a bill in a tap
• Record payments and see who still owes you
• Show a UPI code so a client can pay your own UPI ID

VENDORS AND SPENDING
• Vendors, orders, goods received and payments
• Expenses and claims, with approval before money goes out
• Budgets, and photos of receipts attached to the entry

THE RIGHT VIEW FOR EACH PERSON
Owners, managers and employees see different things. Employees see their own attendance, tasks, claims and pay. You choose who can open each file or folder. You can require two-step login for the business, and lock the app with a fingerprint or face.

WORKS WHEN THE NETWORK DOES NOT
Entries are saved on the phone first and sent when you are back online.

SAY IT INSTEAD OF TYPING IT
Tap the microphone and say the entry or the task, then check it before it is saved. Advanced voice is optional and asks first, because it sends your speech to AI services to understand it.

FOUR LANGUAGES
English, Hindi, Tamil and Arabic, with full right-to-left layout.

BRING YOUR LISTS WITH YOU
Import employees, clients and vendors from Excel, CSV or your contacts. Export your records whenever you like.

PRICE
Your first business is free, with a monthly number of AI voice commands. Optional purchases: Pro, credits, extra storage and extra businesses.

HOW IT DIFFERS FROM WAVES
Waves is our app for friends, families and personal money. Waves Business has none of that: it is only for running a business and its team. You can use the same sign-in for both.

Waves Business never holds your money. Payments happen between you, your team and your bank or payment app. We do not sell your data.

Privacy policy: https://openwaves.ai/en/privacy
Delete your account: https://openwaves.ai/en/delete-account
```

If ads stay, add to PRICE: "Free shows small, non-personalized ads, and short ads you can watch for credits. Pro removes them."

Left out on purpose: buying materials (switched off, `EXPO_PUBLIC_MARKET_ENABLED`), reading receipts with
AI (this app only attaches the photo), tax filing and payroll filing (not in the app).

### Links and category

| Field            | Value                                                        |
| ---------------- | ------------------------------------------------------------ |
| Category         | Business                                                     |
| Privacy policy   | `https://openwaves.ai/en/privacy` (must name this app first) |
| Account deletion | `https://openwaves.ai/en/delete-account`                     |
| Website          | `https://openwaves.ai`                                       |
| Support email    | `hello@openwaves.ai` (the Waves address; owner to confirm)   |

### Graphics

- Icon 512 x 512: `apps/business/store/play-icon-512.png`, drawn by `scripts/render-icons.mjs`.
- Still to make: feature graphic 1024 x 500, and at least two phone screenshots. Use company screens
  only (team, attendance, wages, bills, clients), with made-up names. Do not reuse Waves pictures.

## App access

Choose "All or some functionality is restricted" and give:

```
Sign in with email and password.
Email: <DEMO_OWNER_EMAIL>
Password: <DEMO_OWNER_PASSWORD>
This account owns the business "<DEMO_COMPANY>", filled with sample staff, attendance, wages, clients, bills and vendors. No code is sent for this sign-in.
A second account with an employee's view: <DEMO_STAFF_EMAIL> / <DEMO_STAFF_PASSWORD>
```

Type the real values in the console only, never here. The demo accounts must not have two-step login on.

## Data safety

- Collects or shares required data types: **yes**. Encrypted in transit: **yes** (HTTPS only).
- Account creation: email or phone with a one-time code or password; Google or Apple.
- People can ask for deletion: **yes**, in the app (Settings) and at the deletion link above.

"Shared" uses Play's meaning: not a company working for us on our instructions, and not something the
person asked for. Under that reading only AdMob is "shared".

| Data type                                                 | Collected | Shared | Optional | Purpose                                    | Where in the code                                                                                        |
| --------------------------------------------------------- | --------- | ------ | -------- | ------------------------------------------ | -------------------------------------------------------------------------------------------------------- |
| Name                                                      | Yes       | No     | No       | App functionality, account                 | `src/app/profile.tsx`, `src/data/companyPeople.ts`                                                       |
| Email address                                             | Yes       | No     | No       | App functionality, account                 | `src/lib/auth.tsx`                                                                                       |
| Phone number                                              | Yes       | No     | Yes      | App functionality, account                 | `src/app/phone.tsx`, staff and client records                                                            |
| Address                                                   | Yes       | No     | Yes      | App functionality                          | Profile, business and client details (`src/data/companyDetails.ts`)                                      |
| User IDs                                                  | Yes       | _ads_  | No       | App functionality, analytics               | Supabase account id; RevenueCat (`src/lib/purchases.ts`); ad reward check (`src/lib/rewardedAdsPure.ts`) |
| Other info (birthday)                                     | Yes       | No     | Yes      | App functionality                          | `src/data/companyCalendar.ts`                                                                            |
| User payment info (a UPI ID or similar, no card or login) | Yes       | No     | Yes      | App functionality                          | `src/app/settings/paying.tsx`                                                                            |
| Purchase history                                          | Yes       | No     | Yes      | App functionality                          | `src/lib/purchases.ts` (RevenueCat)                                                                      |
| Other financial info (wages, bills, expenses, dues)       | Yes       | No     | Yes      | App functionality                          | `src/data/companyEntries.ts`, `companyDocuments.ts`, `companyVendors.ts`                                 |
| Precise location (place of an expense, app open only)     | Yes       | No     | Yes      | App functionality                          | `src/lib/location.ts`                                                                                    |
| Approximate location                                      | Yes       | _ads_  | Yes      | App functionality                          | `src/lib/location.ts`; AdMob derives it from the IP address                                              |
| Photos                                                    | Yes       | No     | Yes      | App functionality                          | Receipts, work, logo, profile (`expo-image-picker`, `expo-camera`)                                       |
| Files and docs                                            | Yes       | No     | Yes      | App functionality                          | `src/data/companyFiles.ts`                                                                               |
| Contacts (only the people picked)                         | Yes       | No     | Yes      | App functionality                          | `src/app/contact-picker.tsx`                                                                             |
| Voice recordings (processed, not stored)                  | Yes       | No     | Yes      | App functionality                          | `src/lib/voiceAgent.ts`: Deepgram, then text to OpenRouter, after consent                                |
| Other user content (tasks, notes, complaints, comments)   | Yes       | No     | Yes      | App functionality                          | `src/data/companyWorkday.ts`, `companyClients.ts`, `companyTickets.ts`                                   |
| App interactions                                          | Yes       | _ads_  | No       | Analytics                                  | `src/lib/events.ts` (our own database)                                                                   |
| Crash logs                                                | Yes       | No     | No       | Analytics                                  | Sentry                                                                                                   |
| Diagnostics                                               | Yes       | _ads_  | No       | Analytics                                  | Sentry; AdMob                                                                                            |
| Device or other IDs                                       | Yes       | _ads_  | No       | App functionality, analytics, fraud checks | Push token, install id (`src/lib/events.ts`), signed-in devices; advertising ID for AdMob                |

Every row marked _ads_ is "Shared: yes, for advertising and fraud prevention" while AdMob is in the app.
Without AdMob each becomes "No", and nothing is shared at all.

Answer **no** to: SMS and call logs, calendar, installed apps, web browsing, health, music, videos,
emails. SMS reading is not in this app: the plugin is not registered in `app.json` and no build may set
`WAVES_SMS_READER`.

Voice recordings: tick "processed ephemerally". Not tested on a real build: check the final AAB's merged
manifest and a network capture before sending this form.

## Permissions in the build

Camera, contacts (read), microphone, location while in use, notifications, fingerprint. No background
location, no SMS, no draw-over-other-apps, no all-photos access (`app.json`, `blockedPermissions`).

## Content rating

No violence, sexual content, bad language, drugs or gambling. "Can people interact or share content?"
**Yes**: notes, tasks, files and complaint tickets, only inside a business they were invited to, never
in public. Location sharing with other people: a place can be attached to an expense that colleagues see.
Digital purchases: **yes**.

## Other declarations

| Question                 | Answer                                                                                             |
| ------------------------ | -------------------------------------------------------------------------------------------------- |
| Target audience          | 18 and over                                                                                        |
| Contains ads             | **Yes** while AdMob is in the app, otherwise **No**                                                |
| Advertising ID           | **Yes** while AdMob is in the app. Without it, check the merged manifest has no `AD_ID` permission |
| Financial features       | None: it records wages and bills. No loans, no money transfer, no bank connection                  |
| Government, health, news | No                                                                                                 |
