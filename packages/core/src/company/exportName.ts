import { chosenName, roleWord } from './personName';

/** What a file that leaves the app calls somebody: a file has other readers, so it never says "You". */
export function exportPersonName(
  member:
    | {
        readonly role?: string | null;
        readonly ghost_name?: string | null;
        readonly invite_email?: string | null;
        readonly invite_phone?: string | null;
        readonly profile?: { readonly display_name?: string | null } | null;
      }
    | null
    | undefined,
  words: {
    /** The business; an owner without a name goes by it. */
    readonly company: string | null | undefined;
    readonly locale: string;
    readonly someone: string;
  },
): string {
  if (!member) return words.someone;
  const name = chosenName(member.profile?.display_name ?? member.ghost_name);
  if (name) return name;
  if (member.role === 'admin' && words.company?.trim()) return words.company.trim();
  return (
    roleWord(member.role, words.locale.split('-')[0] ?? 'en') ??
    (member.invite_email?.split('@')[0]?.trim() || member.invite_phone?.trim() || words.someone)
  );
}

const SIDE_WORDS = {
  en: { company: 'The business owes {name}', employee: '{name} owes the business' },
  hi: { company: 'बिज़नेस को {name} को देना है', employee: '{name} को बिज़नेस को देना है' },
  ta: {
    company: '{name}: வணிகம் தர வேண்டியது',
    employee: '{name}: வணிகத்துக்குத் தர வேண்டியது',
  },
  ar: { company: 'المنشأة مدينة لـ {name}', employee: 'على {name} للمنشأة' },
} as const;

/** Who owes whom on a printed statement, by name: "you" would be whoever opens the file. */
export function statementSideText(
  side: 'company_owes' | 'employee_owes',
  name: string,
  locale: string,
): string {
  const words = SIDE_WORDS[(locale.split('-')[0] ?? 'en') as keyof typeof SIDE_WORDS];
  // A function, so a "$" in a name is not read as a pattern.
  return (words ?? SIDE_WORDS.en)[side === 'company_owes' ? 'company' : 'employee'].replace(
    '{name}',
    () => name,
  );
}
