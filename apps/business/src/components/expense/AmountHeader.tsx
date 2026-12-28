/**
 * The amount-forward hero the expense forms share.
 *
 * The number is still the point of these screens, but it no longer costs a
 * third of the first screenful to say so. It used to be a 44pt figure, centred,
 * with the currency on its *own* line below it and nothing beside either —
 * roughly 150pt of height spent on two things that fit comfortably on one line.
 * Everything a person came to do was below the fold before they had typed
 * anything.
 *
 * So: one row. `AmountField`'s `hero` size exists for exactly this — 30pt
 * digits, documented as sitting "on one line beside the currency it is counted
 * in" — and the currency moves from under the number to beside it.
 *
 * The room that frees goes back into the two things that make an amount quick
 * to enter without a keyboard:
 *
 *   * **A stepper either side.** Tap up, tap down. `STEP_MAJOR` is deliberately
 *     one whole unit of the currency rather than the smallest: nobody adjusts a
 *     bill by a paisa, and a stepper that moves by 0.01 is a stepper nobody
 *     uses twice.
 *   * **Quick amounts.** A scrolling row of the figures people actually spend,
 *     which *add* rather than replace — so ₹50 then ₹500 is ₹550, and a
 *     mis-tap is undone by the minus beside the number rather than by clearing
 *     the field. Each chip says `+` for that reason; a chip reading plain "₹50"
 *     over a field showing ₹500 is a question, not a control.
 *
 * Both are shortcuts past the keypad, never a replacement for it: the field is
 * still a field, and a figure that is not on the ladder is still typed.
 */




/**
 * The flag for a currency, from the country its ISO code starts with — INR →
 * 🇮🇳, USD → 🇺🇸, EUR → 🇪🇺. Regional-indicator letters, so there is no image
 * set to ship; a code that does not start with two letters gets no flag.
 */
export function flagFor(currency: string): string | null {
  const country = currency.slice(0, 2).toUpperCase();
  if (!/^[A-Z]{2}$/.test(country)) return null;
  return String.fromCodePoint(...[...country].map((letter) => 0x1f1e6 + letter.charCodeAt(0) - 65));
}
