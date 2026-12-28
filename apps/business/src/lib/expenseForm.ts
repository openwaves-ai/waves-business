/**
 * The expense form's decisions, with no React around them.
 *
 * The add/edit route is a long file, and the parts of it that are easy to get
 * wrong are not the layout — they are the answers to "which figure survives
 * this tap". Those answers live here as plain functions over plain values, so
 * they can be tested without standing up Expo Router, a mirror and a keyboard
 * (mobile's vitest deliberately renders nothing; see vitest.config.ts).
 *
 * The route keeps the state and the side effects. Everything below only reads
 * its arguments and returns what the next state should be.
 */


/** Today, as the ledger stores a date: the device's local calendar day. */
export function todayIso(now: Date = new Date()): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}
