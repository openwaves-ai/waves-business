import { describe, expect, it } from 'vitest';

import { marketErrorCode, marketErrorText, marketStrings } from '../src/company/marketStrings';

const slots = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort();

describe('marketStrings', () => {
  it('fills the same slots in every language', () => {
    for (const words of Object.values(marketStrings))
      for (const [key, text] of Object.entries(marketStrings.en))
        expect(slots(words[key as keyof typeof words]), key).toEqual(slots(text));
  });
});

describe('market errors', () => {
  const s = marketStrings.en;

  it('says what to do for a known refusal and leaves the rest to the caller', () => {
    expect(marketErrorText(s, 'KEY_INVALID')).toBe(s.errKey);
    expect(marketErrorText(s, 'QUOTE_CHANGED')).toBe(s.errChanged);
    expect(marketErrorText(s, 'SOMETHING_NEW')).toBeNull();
    expect(marketErrorText(s, null)).toBeNull();
  });

  it('reads the code from the function reply, and null when there was no reply', async () => {
    const reply = (body: string) => ({ context: new Response(body) });
    expect(await marketErrorCode(reply('{"code":"MARKET_DOWN"}'))).toBe('MARKET_DOWN');
    expect(await marketErrorCode(reply('<html>'))).toBeNull();
    expect(await marketErrorCode(new Error('offline'))).toBeNull();
  });
});
