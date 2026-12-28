import { describe, expect, it } from 'vitest';
import { parseVoiceExpenses } from '../src/lib/voiceExpense';

describe('heardCaptureInput amount forms', () => {
  it.each([
    ['Rs 1000 for food 800 rupees for dress', 'food 1000, dress 800'],
    ['food 1000 and dress 800', 'food 1000, dress 800'],
    ['1000 rupees food, 800 dress', 'food 1000, dress 800'],
  ])('keeps each amount with its own words: %s', (said, note) => {
    const parsed = parseVoiceExpenses(said, []);
    expect(parsed.items.map((item) => item.note)).toEqual([note]);
    expect(parsed.items[0].category).toBe('food');
  });
});
