import { currencySymbol } from '@waves/core';
import { describe, expect, it } from 'vitest';

describe('currencySymbol in Arabic', () => {
  it('finds the symbol even where the locale prints it after the digits', () => {
    const symbol = currencySymbol('INR', 'ar');
    expect(symbol.replace(/[\u200e\u200f\u061c\s]/g, '')).not.toBe('');
  });
});
