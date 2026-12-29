/**
 * The currencies the app offers in the small mobile pickers.
 *
 * This is deliberately not every ISO-4217 code: the mobile sheets need a short,
 * tappable list. It must, however, cover the currencies the rest of the app can
 * already recognise from travel speech/SMS so a traveller is not told in prose
 * that Vietnam works and then blocked from choosing VND in the trip-rate UI.
 */
export const COMMON_CURRENCIES = [
  'INR',
  'USD',
  'EUR',
  'GBP',
  'AED',
  'SGD',
  'AUD',
  'THB',
  'VND',
  'IDR',
  'MYR',
  'PHP',
  'JPY',
  'KRW',
  'LKR',
  'NPR',
] as const;
