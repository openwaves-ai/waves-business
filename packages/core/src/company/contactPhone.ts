import { companyErrorText } from './errors';

/** Digits of the app's other languages, as 0-9: Arabic, Persian, Hindi, Tamil. */
const ZEROS = [0x0660, 0x06f0, 0x0966, 0x0be6];
const plainDigits = (v: string): string =>
  v.replace(/[\u0660-\u0669\u06F0-\u06F9\u0966-\u096F\u0BE6-\u0BEF]/g, (ch) => {
    const code = ch.charCodeAt(0);
    return String(code - ZEROS.find((zero) => code >= zero && code <= zero + 9)!);
  });

/**
 * Whether the server will take this phone for a client, vendor, bill or business: digits,
 * + first, spaces, ( ) - . and an extension at the end. The same rule as
 * `waves_company_phone` in SQL. Empty is fine, and so is a saved number sent back
 * unchanged, so an old bad one never blocks a change to another field.
 */
export function contactPhoneValid(typed: string, saved?: string | null): boolean {
  const raw = typed.trim();
  if (!raw || raw === saved?.trim()) return true;
  const v = plainDigits(raw)
    .replace(/[\u00A0\u2007\u2009\u202F]/g, ' ')
    .replace(/[\u2010-\u2013\u2212]/g, '-')
    .replace(/\uFF0B/g, '+')
    .replace(/[\u200B-\u200F\u202A-\u202E\u2060\u2066-\u2069\uFEFF]/g, '')
    .trim();
  if (v.length > 32 || !/^\+?[0-9(). -]+((ext\.?|x|#) ?[0-9]{1,6})?$/i.test(v)) return false;
  const digits = v.replace(/(ext\.?|x|#).*$/i, '').replace(/\D/g, '').length;
  return digits >= 3 && digits <= 15;
}

/** The sentence to show under the field, or null when the phone is fine. */
export function contactPhoneError(
  typed: string,
  saved: string | null | undefined,
  language: string,
): string | null {
  return contactPhoneValid(typed, saved) ? null : companyErrorText('INVALID_PHONE', language);
}

/** A person added to the team is invited by this number, so it cannot carry letters or an extension. */
export function staffPhoneError(typed: string, language: string): string | null {
  return contactPhoneValid(typed) && !/[a-z#]/i.test(typed)
    ? null
    : companyErrorText('INVALID_PHONE', language);
}
