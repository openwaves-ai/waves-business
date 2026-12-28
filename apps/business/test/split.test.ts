import { describe, expect, it } from 'vitest';

import { computeShares } from '@waves/core';

import { entryValues, exactValues, formatEntry, parseEntry } from '../src/lib/split';

describe('parseEntry', () => {
  it('reads whole shares', () => {
    expect(parseEntry('shares', '3')).toBe(3);
    expect(parseEntry('shares', ' 12 ')).toBe(12);
  });

  it('reads a half share — fractional shares up to two decimal places', () => {
    expect(parseEntry('shares', '0.5')).toBe(0.5);
    expect(parseEntry('shares', '1.5')).toBe(1.5);
    expect(parseEntry('shares', '2.25')).toBe(2.25);
    expect(parseEntry('shares', '.5')).toBe(0.5);
  });

  it('accepts a comma as the decimal separator, like some locales type one', () => {
    expect(parseEntry('shares', '1,5')).toBe(1.5);
    expect(parseEntry('shares', '0,5')).toBe(0.5);
  });

  it('refuses a third decimal place, a negative share, and junk, rather than rounding', () => {
    expect(parseEntry('shares', '1.333')).toBeNull();
    expect(parseEntry('shares', '0.001')).toBeNull();
    expect(parseEntry('shares', '-1')).toBeNull();
    expect(parseEntry('shares', '-0.5')).toBeNull();
    expect(parseEntry('shares', 'two')).toBeNull();
  });

  it('rejects share weights too large for the input field contract', () => {
    expect(parseEntry('shares', '999999999')).toBeNull();
    expect(parseEntry('shares', '1000000000')).toBeNull();
  });

  it('rejects a weight above the wire limit before it ever reaches the server', () => {
    // `@waves/core`'s own ceiling — a value past it is well-formed by WEIGHT's
    // digit count alone, but the write and sync handlers refuse it, so the
    // field has to refuse it first rather than let it fail late and unclearly.
    expect(parseEntry('shares', '1000000')).toBe(1_000_000);
    expect(parseEntry('shares', '1000000.01')).toBeNull();
    expect(parseEntry('shares', '1000001')).toBeNull();
  });

  it('reads percentages as basis points', () => {
    expect(parseEntry('percent', '25')).toBe(2500);
    expect(parseEntry('percent', '33.33')).toBe(3333);
    expect(parseEntry('percent', '33.3')).toBe(3330);
    expect(parseEntry('percent', '100')).toBe(10000);
    expect(parseEntry('percent', '.5')).toBe(50);
  });

  it('converts in decimal, not in floating point', () => {
    // 0.29 * 10000 is 2899.9999999999995 — one paisa off, silently.
    expect(parseEntry('percent', '0.29')).toBe(29);
    expect(parseEntry('percent', '8.11')).toBe(811);
  });

  it('refuses a third decimal place, trailing decimal ambiguity, negatives and anything over 100', () => {
    expect(parseEntry('percent', '33.333')).toBeNull();
    expect(parseEntry('percent', '33.')).toBeNull();
    expect(parseEntry('percent', '-1')).toBeNull();
    expect(parseEntry('percent', '101')).toBeNull();
  });

  it('treats a field nobody has typed in yet as zero, not as an error', () => {
    expect(parseEntry('percent', '')).toBe(0);
    expect(parseEntry('percent', '.')).toBe(0);
    expect(parseEntry('shares', '')).toBe(0);
  });
});

describe('formatEntry', () => {
  it('round-trips a percentage back into the field it came from', () => {
    for (const text of ['25', '33.33', '33.3', '0.29', '100', '12.05']) {
      expect(formatEntry('percent', parseEntry('percent', text) ?? -1)).toBe(text);
    }
  });

  it('shows a share with no trailing zero', () => {
    expect(formatEntry('shares', 0.5)).toBe('0.5');
    expect(formatEntry('shares', 1)).toBe('1');
    expect(formatEntry('shares', 1.25)).toBe('1.25');
    expect(formatEntry('shares', 2)).toBe('2');
  });
});

describe('what the screen hands to the money engine', () => {
  const people = ['a', 'b', 'c'];

  it('splits by weight', () => {
    const shares = computeShares({
      amount: 6000n,
      currency: 'INR',
      params: {
        kind: 'shares',
        weights: entryValues('shares', { a: '3', b: '2', c: '1' }, people),
      },
      participants: people,
      seed: 'expense-1',
    });
    expect(shares.get('a')).toBe(3000n);
    expect(shares.get('b')).toBe(2000n);
    expect(shares.get('c')).toBe(1000n);
  });

  it('handles a large shares split without dropping participants or minor units', () => {
    const many = Array.from({ length: 256 }, (_, index) => `m${index}`);
    const entries = Object.fromEntries(many.map((id, index) => [id, String((index % 5) + 1)]));
    const shares = computeShares({
      amount: 123456789n,
      currency: 'INR',
      params: { kind: 'shares', weights: entryValues('shares', entries, many) },
      participants: many,
      seed: 'large-expense',
    });

    expect(shares.size).toBe(many.length);
    expect([...shares.values()].reduce((sum, share) => sum + share, 0n)).toBe(123456789n);
  });
});

describe('an exact split', () => {
  const people = ['a', 'b', 'c'];

  it('reads each field as money in the expense currency', () => {
    expect(exactValues({ a: '12.50', b: '7', c: '' }, people, 'INR')).toEqual({
      a: 1250n,
      b: 700n,
      c: 0n,
    });
  });

  it('reads a currency with no minor unit as whole units', () => {
    expect(exactValues({ a: '1200', b: '800', c: '0' }, people, 'JPY')).toEqual({
      a: 1200n,
      b: 800n,
      c: 0n,
    });
  });

  it('leaves out anybody who is not in the split', () => {
    // `d` was ticked off after their figure was typed; the text is kept on the
    // screen but must not reach the engine, which rejects a non-participant.
    expect(exactValues({ a: '10', b: '10', c: '10', d: '99' }, people, 'INR')).toEqual({
      a: 1000n,
      b: 1000n,
      c: 1000n,
    });
  });
});
