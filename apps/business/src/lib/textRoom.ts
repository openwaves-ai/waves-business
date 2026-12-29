/**
 * About how wide a text is, without drawing it. Only for choosing a layout (is there room for this
 * name beside that chip?), never for placing anything: the widths are rounded up a little.
 */

/** Marks drawn above or below a letter: they take no width of their own. */
const isMark = (c: number): boolean =>
  c === 0x0bc0 || // Tamil
  c === 0x0bcd ||
  (c >= 0x0900 && c <= 0x0902) || // Devanagari
  c === 0x093c ||
  (c >= 0x0941 && c <= 0x0948) ||
  c === 0x094d ||
  (c >= 0x064b && c <= 0x065f) || // Arabic
  (c >= 0x2066 && c <= 0x2069); // direction marks

/** Width of a letter as a share of the font size, in bold. */
const share = (c: number): number =>
  isMark(c) ? 0 : c >= 0x0b80 && c <= 0x0bff ? 0.9 : c >= 0x0900 && c <= 0x097f ? 0.7 : 0.58;

export function wordWidth(word: string, fontSize: number): number {
  let sum = 0;
  for (const ch of word) sum += share(ch.codePointAt(0) ?? 0);
  return sum * fontSize;
}

/** Enough for a text of several words to read well over two or three lines; for a line that is cut, all it gets. */
export const COMFORT = 100;

/**
 * The least room these texts should get beside something else, at normal text size: the longest
 * word whole (a name must not break inside a word), and 100 dp when the text is that long.
 */
export function textRoom(texts: readonly (string | null | undefined)[], fontSize = 16): number {
  let room = 0;
  for (const text of texts) {
    if (!text) continue;
    const longest = Math.max(...text.split(/\s+/).map((w) => wordWidth(w, fontSize)));
    room = Math.max(room, longest, Math.min(COMFORT, wordWidth(text, fontSize)));
  }
  return Math.ceil(room);
}
