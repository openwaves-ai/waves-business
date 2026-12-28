import { describe, expect, it } from 'vitest';
import { detectBalanceQuery, detectOwedDirection } from '../src/lib/voiceExpense';

describe('detectOwedDirection', () => {
  it('recognizes overall owed and owe questions as balance queries', () => {
    for (const text of [
      'who owes me?',
      'what am I owed',
      'how much am I owed overall',
      'who owes me the most across groups',
    ]) {
      expect(detectOwedDirection(text)).toBe('owed');
      expect(detectBalanceQuery(text)).toEqual({ kind: 'balance' });
    }
    for (const text of ['who do I owe', 'what do I owe?', 'how much do I owe overall']) {
      expect(detectOwedDirection(text)).toBe('owe');
      expect(detectBalanceQuery(text)).toEqual({ kind: 'balance' });
    }
  });
  it('leaves named people, named groups, and unrelated questions alone', () => {
    for (const text of [
      'how much do I owe Matt',
      'who owes me in Goa',
      'what is my balance',
      'what am I owed for lunch',
      'add 500 to Goa',
    ])
      expect(detectOwedDirection(text)).toBeNull();
    expect(detectBalanceQuery('how much do I owe Matt')).toEqual({ kind: 'person', who: 'Matt' });
  });
});
