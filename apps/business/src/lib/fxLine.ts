/**
 * The words around a foreign-currency amount, kept out of the components so
 * they can be tested without React Native.
 *
 * Plain on purpose: "1 $ = ₹93.00 · today's rate", never "mid-market" or
 * "quote". Presentation only — the stored rate and the conversion are untouched.
 */

import { type FxRecord } from '@waves/core';


/**
 * The credit a source's terms require wherever its rate is shown, or null.
 * ExchangeRate-API's open access asks for exactly this text, linking to them;
 * it stays in English in every language because it is their name.
 */
export function rateAttribution(fx: Pick<FxRecord, 'source'> | null | undefined): {
  text: string;
  url: string;
} | null {
  return fx?.source === 'exchangerate-api'
    ? { text: 'Rates By Exchange Rate API', url: 'https://www.exchangerate-api.com' }
    : null;
}
