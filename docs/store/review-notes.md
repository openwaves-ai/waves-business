# Review notes for both stores

Text to paste into the consoles. Written 2026-12-29 for `release/1.0-candidate` (06becc6). The walk-through was
read from the code, **not tried on a store build**: do it once with the demo login before submitting.

**Never write a real login in this repository, it is public.** Type the values in the consoles only.

## Before pasting

- [ ] Two demo accounts exist, with email and password. No one-time code, no two-step login. Google wants
      [logins that work at any time, from anywhere](https://support.google.com/googleplay/android-developer/answer/15748846).
- [ ] The demo business has made-up people, this month's attendance, a few clients, an estimate, a bill, and a
      vendor with an open order. No real names, numbers or bank details.
- [ ] The business server functions are live. Without them the app opens but has nothing to show.
- [ ] The policy and deletion pages are live (a store build stops without them).
- [ ] The store products exist, or the purchase paragraph is removed.
- [ ] Somebody checks that the demo business is still whole on the day of submission: a reviewer may delete things.

## Apple: App Store Connect > the version > App Review Information

Tick "Sign-in required", put the owner login in the two fields, and paste this in Notes:

```
Waves Business is for owners of small businesses and their staff. It keeps attendance, leave, wages, tasks, clients, estimates, bills and vendors.

LOGINS (sign in with email; no code is sent)
Owner: <DEMO_OWNER_EMAIL> / <DEMO_OWNER_PASSWORD>
Employee: <DEMO_STAFF_EMAIL> / <DEMO_STAFF_PASSWORD>
Both open the business "<DEMO_COMPANY>". All people and amounts in it are invented.

FIVE MINUTES (owner login)
1. Team > Attendance: mark one person present and one on a half day.
2. More > Pay wages: see the pay worked out from attendance. This only writes a record; no money is sent.
3. More > Clients: open a client, make an estimate, then "Convert to bill" and share it as a PDF.
4. Vendors: open the vendor's order and mark the goods as received.
5. Sign out and sign in as the employee: a smaller app, with this person's own attendance, leave, tasks and pay.

DELETE AN ACCOUNT
Settings > Delete account. Please use a new account for this: the demo owner is the only owner of the demo business, so the app asks them to hand it over or delete it first.

NO MONEY MOVES IN THIS APP
It is a record book. Wages, bills and vendor payments are written down after they are paid somewhere else. There is no wallet, transfer, loan, wage advance from us, card or bank connection. A bill can show the business's own UPI code (an Indian payment code), so a client can pay for real-world work with their own bank app. We are not part of that payment and take no fee.

IN-APP PURCHASE
Extra storage and additional businesses, as auto-renewing subscriptions. The first business is free.

PERMISSIONS (each asked at the moment of use; the app works without them)
Contacts: to pick a staff member or client. Only the picked person is sent.
Microphone and speech recognition: to say an entry instead of typing it. The phone's speech service returns text; we never receive a recording.
Camera and photos: receipts, bills, work photos, logo, and the QR code of an invite.
Location, while using: only to add a place to an expense claim, on a map. Staff are not tracked, and attendance records no location.
Notifications: approvals, tasks and reminders.
Face ID: the optional app lock.

USAGE DATA
After the first sign-in the app asks whether it may count screens opened and a few steps, in our own database. Nothing is counted before a yes. Settings > Privacy has the switch. No tracking, no ads.

AI
The app sends no voice, photo or record to an AI service. A user may connect their own AI assistant to one business, on a consent screen that names it; an owner can switch this off.

HOW IT DIFFERS FROM OUR APP "WAVES" (4.3)
Waves is for private people: splitting costs with friends, and household and personal budgets. Waves Business is for employers and their staff. It has no friends list, bill splitting or personal budgets. Its objects are employees, attendance, leave, payslips, tasks, clients, estimates, bills, vendors and purchase orders, with owner, manager and employee roles. Somebody invited by an employer should not need a personal money app to see their attendance. The two apps share one sign-in so that people do not need a second account.

Contact for this review: <REVIEW CONTACT NAME>, <PHONE>, <EMAIL>
```

Rules behind it: [2.1, 3.1.1, 3.1.3(e), 4.3, 5.1.1 and 5.1.2](https://developer.apple.com/app-store/review/guidelines/).

## Google: Play Console > App content > App access

Choose "All or some functionality in my app is restricted" and add two entries.

| Field                 | Owner                                                                              | Employee                                             |
| --------------------- | ---------------------------------------------------------------------------------- | ---------------------------------------------------- |
| Name                  | Owner of a sample business                                                         | Employee of the same business                        |
| Username, password    | `<DEMO_OWNER_EMAIL>`, `<DEMO_OWNER_PASSWORD>`                                      | `<DEMO_STAFF_EMAIL>`, `<DEMO_STAFF_PASSWORD>`        |
| Any other information | Sign in with email. No code is sent. All features are open, no purchase is needed. | Shows what an employee sees: own attendance and pay. |

If a reviewer asks, or if there is a notes field for the release:

```
Waves Business keeps a small business's attendance, wages, clients, bills and vendors. It records payments made elsewhere and moves no money. Contacts are read on the phone, and only a picked person is sent. Location is used only while the app is open, to add a place to an expense claim; staff are never tracked. The microphone feeds the phone's own speech service. No SMS, call log or background location. No ads.
```

## What a reviewer may question

| Question                                                         | Honest answer today                                                                                                                             |
| ---------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| "Waves also has a business space, so is this a duplicate?" (4.3) | **The weakest point.** It is true until the business space leaves Waves. The owner should set a date for that, and the notes should not deny it |
| "How do people withdraw consent to usage data?" (5.1.1(ii))      | Settings > Privacy > "Count how I use the app". The app asks once after the first sign-in, and counts nothing before a yes                      |
| "Notifications never arrive"                                     | True until push is set up ([release.md](../release.md)). Until then take the notifications line out of the notes                                |
| "Staff data without the person's consent?"                       | The employer enters it and is responsible for it. The policy draft says so, and tells the employee whom to ask                                  |
