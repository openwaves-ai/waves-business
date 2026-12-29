/**
 * The pure pieces behind the foreign-currency rate card.
 *
 * `currencyMark` and `currencyName` label the currency chips; `parseMinor` is
 * how the card reads "what your bank charged" before implying a rate from it.
 * It must read digits, never a float — `4562.50` is 456250 paise exactly — and
 * refuse anything that is not plainly an amount, so the card can say so rather
 * than store a rate implied by garbage. The rest of the card (the effect that
 * recomputes the rate when the expense amount changes) is React state and is
 * left to the device flows.
 */

import { describe, expect, it, vi } from 'vitest';

import { currencyMark, currencyName } from '../src/lib/tripRates';

// The component module pulls React Native, the UI kit and the network in at
// import time; none of that is under test here.
vi.mock('react-native', () => ({ TextInput: () => null, View: () => null }));
vi.mock('expo-linear-gradient', () => ({ LinearGradient: () => null }));
vi.mock('@waves/ui', () => ({
  Button: () => null,
  Callout: () => null,
  Card: () => null,
  ChipRow: () => null,
  Row: () => null,
  Text: () => null,
  useTheme: () => ({}),
}));
vi.mock('@/i18n', () => ({ useStrings: () => ({ t: {} }) }));
vi.mock('@/lib/errors', () => ({ friendlyError: (error: unknown) => String(error) }));
vi.mock('@/data/api', () => ({ fetchFxRate: vi.fn() }));

describe('currencyMark', () => {
  it('gives a currency’s own symbol', () => {
    expect(currencyMark('INR')).toBe('₹');
    expect(currencyMark('USD')).toBe('$');
    expect(currencyMark('EUR')).toBe('€');
  });

  it('is empty when the only "symbol" is the code itself, so a chip never reads "AED AED"', () => {
    expect(currencyMark('AED')).toBe('');
    expect(currencyMark('SGD')).toBe('');
    expect(currencyMark('ZZZ')).toBe('');
  });
});

describe('currencyName', () => {
  it('names a currency in the reader’s language', () => {
    // Case-insensitive: ICU releases have differed on "Dong" vs "dong".
    expect(currencyName('VND', 'en')).toMatch(/^vietnamese dong$/i);
    expect(currencyName('INR', 'en')).toMatch(/^indian rupee$/i);
  });

  it('is null — not the code again — where the platform has no name for it', () => {
    expect(currencyName('ZZZ', 'en')).toBeNull();
  });

  it('is null rather than a crash for a code or locale the platform rejects', () => {
    expect(currencyName('not-a-code', 'en')).toBeNull();
    expect(currencyName('INR', '!!')).toBeNull();
  });

  it('is null when the runtime has no Intl.DisplayNames at all', () => {
    const original = Intl.DisplayNames;
    try {
      (Intl as { DisplayNames?: unknown }).DisplayNames = undefined;
      expect(currencyName('INR', 'en')).toBeNull();
    } finally {
      (Intl as { DisplayNames?: unknown }).DisplayNames = original;
    }
  });
});
