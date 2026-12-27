import { describe, expect, it } from 'vitest';

import { firstSteps, readDailyWage } from '../src/lib/firstSteps';

describe('firstSteps', () => {
  it('keeps the order and marks what is done', () => {
    expect(firstSteps({ people: true, site: false, client: false, estimate: true })).toEqual([
      { step: 'people', done: true },
      { step: 'site', done: false },
      { step: 'client', done: false },
      { step: 'estimate', done: true },
    ]);
  });
});

describe('readDailyWage', () => {
  it('reads an amount in minor units', () => {
    expect(readDailyWage('900', 'INR')).toBe(90000n);
    expect(readDailyWage(' 850.50 ', 'INR')).toBe(85050n);
  });
  it('treats blank as not given', () => {
    expect(readDailyWage('  ', 'INR')).toBeNull();
  });
  it('refuses zero, a minus and words', () => {
    for (const typed of ['0', '-5', 'abc']) expect(readDailyWage(typed, 'INR')).toBe('invalid');
  });
});
