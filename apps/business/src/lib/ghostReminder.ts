/**
 * Reminding someone who is not on Waves yet.
 *
 * The in-app nudge is a push notification, so it needs an account. A member
 * somebody typed in by name ("ghost") has none — but often has the phone or
 * email they were added with (`invite_phone`, E.164, and `invite_email`). The
 * reminder goes out over that instead, from the user's own WhatsApp, SMS or
 * mail app, and carries the group's join link so it doubles as an invite.
 *
 * Pure: the screens open the URLs in `ghostReminderPlan` in order and fall back
 * to the system share sheet when none of them opens.
 */

/** The digits of a phone number, as WhatsApp and wa.me want it: no `+`, no spaces. */
export function phoneDigits(phone: string | null | undefined): string {
  return (phone ?? '').replace(/\D/g, '');
}

export function whatsappAppUrl(phone: string, text: string): string {
  return `whatsapp://send?phone=${phoneDigits(phone)}&text=${encodeURIComponent(text)}`;
}
