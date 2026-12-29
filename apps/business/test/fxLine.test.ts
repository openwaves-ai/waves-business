import { describe, expect, it } from 'vitest';

import { fxRate, toFxRecord } from '@waves/core';

import { rateAttribution } from '../src/lib/fxLine';
const record = (source: string) =>
  toFxRecord(
    fxRate({
      num: 9300n,
      den: 100n,
      from: 'USD',
      to: 'INR',
      ts: '2026-01-01T00:00:00.000Z',
      source,
    }),
  );

describe('rateAttribution', () => {
  it('credits ExchangeRate-API, linked, and nobody else', () => {
    expect(rateAttribution(record('exchangerate-api'))).toEqual({
      text: 'Rates By Exchange Rate API',
      url: 'https://www.exchangerate-api.com',
    });
    expect(rateAttribution(record('ecb'))).toBeNull();
    expect(rateAttribution(record('currency-api'))).toBeNull();
    expect(rateAttribution(null)).toBeNull();
  });
});
