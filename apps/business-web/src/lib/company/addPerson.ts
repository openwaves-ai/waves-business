/** Checks for the "Add a person" form, kept apart from the page so they can be tested. */
import {
  normalisePhoneInRegion,
  parseMinorInput,
  staffPhoneError,
  type CurrencyCode,
} from '@waves/core';

export type NewPerson = { name: string; phone: string | null; dailyRateMinor: string | null };
export type NewPersonProblem = 'name' | 'phone' | 'wage';

/** The country code a bare number is read in. Only rupees point at one country. */
const dialFor = (currency: string): string | null => (currency === 'INR' ? '+91' : null);

export function readNewPerson(
  input: { name: string; phone: string; wage: string },
  currency: string,
): { person: NewPerson } | { problem: NewPersonProblem } {
  const name = input.name.trim();
  if (!name) return { problem: 'name' };

  let phone: string | null = null;
  if (input.phone.trim()) {
    // Letters would be dropped silently and the rest read as somebody else's number.
    if (staffPhoneError(input.phone, 'en')) return { problem: 'phone' };
    try {
      phone = normalisePhoneInRegion(input.phone, dialFor(currency));
    } catch {
      return { problem: 'phone' };
    }
  }

  let dailyRateMinor: string | null = null;
  if (input.wage.trim()) {
    try {
      const minor = parseMinorInput(input.wage, currency as CurrencyCode);
      // The parser drops a minus sign, so "-5" would be read as 5.
      if (minor <= 0n || input.wage.includes('-')) return { problem: 'wage' };
      dailyRateMinor = minor.toString();
    } catch {
      return { problem: 'wage' };
    }
  }
  return { person: { name, phone, dailyRateMinor } };
}
