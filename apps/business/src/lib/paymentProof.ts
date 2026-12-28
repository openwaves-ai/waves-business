/**
 * The pure rules behind the "you paid" card: how many proofs a payment can
 * hold, when it may be reminded about again, and which day it was paid.
 *
 * The database is the authority on all three (`waves_attach_settlement_proof`,
 * `waves_remind_settlement_confirm`, `settlements.paid_at`); these mirror it so
 * the card can hide a button that would only be refused and say "Reminded 2h
 * ago" without a round trip.
 */


/** The phone's digits as WhatsApp wants them: no `+`, no spaces. */
export function phoneDigits(phone: string | null | undefined): string {
  return (phone ?? '').replace(/\D/g, '');
}

/**
 * Where to send a reminder to someone not on Waves: the WhatsApp app, then
 * wa.me, when they have a phone; otherwise nothing, and the caller falls back to
 * the share sheet.
 */
export function reminderUrls(phone: string | null | undefined, text: string): string[] {
  const digits = phoneDigits(phone);
  if (!digits) return [];
  const encoded = encodeURIComponent(text);
  return [
    `whatsapp://send?phone=${digits}&text=${encoded}`,
    `https://wa.me/${digits}?text=${encoded}`,
  ];
}
