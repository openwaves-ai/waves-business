/** What to call somebody on screen when they never chose a name. */

const ROLE_WORDS = {
  en: { admin: 'Owner', manager: 'Manager' },
  hi: { admin: 'मालिक', manager: 'मैनेजर' },
  ta: { admin: 'உரிமையாளர்', manager: 'மேலாளர்' },
  ar: { admin: 'المالك', manager: 'المدير' },
} as const;

/** What the account screens store for a blank name; to anybody else it would name the wrong person. */
const YOU = new Set(['you', 'आप', 'நீங்கள்', 'أنت']);

/** A stored name somebody chose, or '' ("Guest" is what the server stores before anyone has). */
export function chosenName(stored: string | null | undefined): string {
  const name = (stored ?? '')
    // Private-use glyphs (e.g. U+F8FF from iOS contacts) render as junk on Android.
    .replace(/[\uE000-\uF8FF]/g, '')
    .trim();
  const plain = name.toLowerCase();
  return plain === 'guest' || YOU.has(plain) ? '' : name;
}

/** "Owner" or "Manager" in the reader's language; null for everybody else. */
export function roleWord(role: string | null | undefined, language: string): string | null {
  const words = ROLE_WORDS[language as keyof typeof ROLE_WORDS] ?? ROLE_WORDS.en;
  return role === 'admin' || role === 'manager' ? words[role] : null;
}

/** The server's names-only people list, with the role in place of a name nobody chose. */
export function namedPeople<P extends { display_name: string; role: string }>(
  people: readonly P[],
  language: string,
): P[] {
  return people.map((p) => ({
    ...p,
    display_name: chosenName(p.display_name) || (roleWord(p.role, language) ?? ''),
  }));
}
