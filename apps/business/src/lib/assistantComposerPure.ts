/**
 * The typed composer's rules, apart from the screen.
 *
 * What is typed goes through the same pipeline as what is said, so it is
 * cleaned the way a transcript is: whitespace collapsed, ends trimmed, capped
 * at a length no spoken sentence reaches.
 */

/** A spoken command is a sentence or two; a pasted essay is not one. */
export const MAX_TYPED_CHARS = 300;

/** The text to send, or null when there is nothing worth sending. */
export function cleanTyped(raw: string | null | undefined): string | null {
  if (typeof raw !== 'string') return null;
  const collapsed = raw.replace(/\s+/g, ' ').trim();
  if (collapsed.length === 0) return null;
  return Array.from(collapsed).slice(0, MAX_TYPED_CHARS).join('').trimEnd();
}

export function canSendTyped(raw: string | null | undefined, busy: boolean): boolean {
  return !busy && cleanTyped(raw) !== null;
}
