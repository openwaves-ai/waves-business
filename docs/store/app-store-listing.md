# App Store Connect: the text and the answers

Draft for **Waves Business** (`app.waves.business`), read from the code on 2026-12-29. Not submitted.
[store-readiness.md](../store-readiness.md) says what still blocks it. The privacy answers follow the same
facts as [play-listing.md](play-listing.md), which cites the files.

## Listing

### Name (30 characters max)

```
Waves Business
```

### Subtitle (30 characters max)

```
Attendance, wages and bills
```

### Promotional text (170 characters max)

```
Mark attendance, work out wages, hand out tasks, send bills and keep vendors straight. One app for your team, and each person sees only what they should.
```

### Keywords (100 characters max, commas, no spaces)

```
staff,attendance,payroll,payslip,leave,tasks,invoice,estimate,vendor,client,shop,employee,team,crm
```

### Description (4000 characters max)

```
Waves Business is for the owner of a small team: a shop, a clinic, a workshop, a contractor. It keeps attendance, wages, tasks, clients, bills and vendors in one place, and gives each person on the team a view of their own.

STAFF, ATTENDANCE AND LEAVE
• Mark the day for one person or the whole team: present, half day, absent or on leave
• See attendance by day, week or month
• Leave requests, holidays, birthdays and a team calendar

WAGES WITHOUT THE NOTEBOOK
• Wages worked out from the days or hours marked
• Advances, allowances and part payments, with what is still due
• Share a payslip, or export a statement for each person

DAILY WORK
• Give a task to a person, with a site, a due time and a priority
• See what is open, late, blocked or done

CLIENTS AND BILLS
• Enquiries, clients, notes and follow-up reminders
• Estimates and bills you can share, and an estimate becomes a bill in a tap
• Record payments and see who still owes you

VENDORS AND SPENDING
• Vendors, orders, goods received and payments
• Expenses and claims, with approval before money goes out
• Budgets, and photos of receipts attached to the entry

THE RIGHT VIEW FOR EACH PERSON
Owners, managers and employees see different things. Employees see their own attendance, tasks, claims and pay. You can require two-step login for the business, and lock the app with Face ID or Touch ID.

WORKS WHEN THE NETWORK DOES NOT
Entries are saved on the phone first and sent when you are back online.

SAY IT INSTEAD OF TYPING IT
Say the entry or the task, then check it before it is saved. Advanced voice is optional and asks first, because it sends your speech to AI services to understand it.

FOUR LANGUAGES
English, Hindi, Tamil and Arabic, with full right-to-left layout.

PRICE
Your first business is free, with a monthly number of AI voice commands. Optional purchases: Waves Pro, credits, extra storage and extra businesses. Subscriptions renew until cancelled in your Apple Account settings.

HOW IT DIFFERS FROM WAVES
Waves is our app for friends, families and personal money. Waves Business is only for running a business and its team. You can use the same sign-in for both.

Waves Business never holds your money. Payments happen between you, your team and your bank or payment app.

Terms: https://openwaves.ai/en/terms
Privacy: https://openwaves.ai/en/privacy
```

### Other fields

| Field              | Value                                                                                  |
| ------------------ | -------------------------------------------------------------------------------------- |
| Category           | Business (second: Productivity)                                                        |
| Support URL        | `https://openwaves.ai` (Apple wants a page with a way to contact you: owner to check)  |
| Privacy policy URL | `https://openwaves.ai/en/privacy` (must name this app first)                           |
| Copyright          | `<YEAR> <LEGAL OWNER>`                                                                 |
| Screenshots        | Still to make: iPhone 6.9 inch, and iPad 13 inch if iPad stays supported in `app.json` |

## App Privacy (the privacy label)

**Used to track you: nothing.** `NSPrivacyTracking` is false, there is no tracking prompt, and ads are
requested as non-personalized (`src/components/AdSlot.tsx`, `src/lib/adGateRunner.ts`).

Everything below is **linked to the person**, because it sits under their account. It matches
`ios.privacyManifests` in `apps/business/app.json`; change both together.

| Apple category | Types                                                              | Purpose                                           |
| -------------- | ------------------------------------------------------------------ | ------------------------------------------------- |
| Contact Info   | Name, email address, phone number, physical address                | App functionality                                 |
| Contacts       | Contacts (only the people picked)                                  | App functionality                                 |
| Financial Info | Payment info (a UPI ID or similar), other financial info           | App functionality                                 |
| Purchases      | Purchase history                                                   | App functionality                                 |
| Location       | Precise location (place of an expense)                             | App functionality                                 |
| User Content   | Photos or videos, audio data, customer support, other user content | App functionality                                 |
| Identifiers    | User ID                                                            | App functionality, analytics                      |
| Identifiers    | Device ID                                                          | App functionality, _ads: third-party advertising_ |
| Usage Data     | Product interaction                                                | Analytics                                         |
| Usage Data     | _ads: advertising data_                                            | _Third-party advertising_                         |
| Diagnostics    | Crash data, performance data, other diagnostic data                | App functionality                                 |

The _ads_ entries go away if AdMob is removed: take them out of `app.json` at the same time. Audio is
streamed for transcription and not stored; it is declared anyway, as the careful reading.

## Age rating

No to every content question. In the 2026 questions: user-generated content **yes**, only inside a private
business; messaging with strangers **no**; ads **yes** while AdMob is in the app; an AI assistant **yes**
(it fills in entries and tasks from speech).

## Export compliance

`ITSAppUsesNonExemptEncryption` is `false` in the build's Info.plist: HTTPS and the encryption built into
iOS, plus standard algorithms for data on the phone. The account holder answers for this; check it once.

## Review notes

```
Waves Business is for owners of small businesses and their staff: attendance, leave, wages, tasks, clients, estimates and bills, vendors, budgets.

DEMO ACCOUNT (owner)
Email: <DEMO_OWNER_EMAIL>   Password: <DEMO_OWNER_PASSWORD>
It opens the business "<DEMO_COMPANY>" with sample data. No code is sent for this sign-in.
DEMO ACCOUNT (employee view)
Email: <DEMO_STAFF_EMAIL>   Password: <DEMO_STAFF_PASSWORD>

WHERE TO LOOK
1. Team > Attendance: mark a day, then Wages: see the pay worked out from it.
2. Clients: open a client, make an estimate, turn it into a bill.
3. Vendors: open an order and record goods received.
4. Settings > Delete account: deletion in the app.

HOW THIS DIFFERS FROM OUR APP "WAVES" (guideline 4.3)
Waves is for private people: splitting bills with friends, household budgets, personal spending. Waves Business has no friends list, no bill splitting and no personal money. Its main objects are employees, attendance, leave, payslips, tasks, clients, estimates, bills, vendors and purchase orders, with owner, manager and employee roles. The people who use it are different, and staff who are invited by an employer should not need a personal finance app to see their attendance. Both apps come from us, share the sign-in system, and are designed and maintained as separate products.

PAYMENTS
Pro, credits, extra storage and extra businesses are in-app purchases. A bill can show the business's own UPI code so its client can pay for real-world work; the app never handles that money (guideline 3.1.3(e)).

MICROPHONE AND AI
Speech is sent to Deepgram and, as text, to a language model through OpenRouter, only after the person agrees on a screen that names them (Settings > Privacy turns it off). Photos are never sent to an AI service.
```

Type the real login in App Store Connect only, never here.

### Before the 4.3 text is true

- A business space still exists in Waves too. If a reviewer opens both apps they will see that overlap, so
  the owner should decide when it leaves Waves.
- Settings still has a few screens that came from Waves (friend invites, money packs, categories). Hiding
  them would make the case stronger.
