import { describe, expect, it } from 'vitest';

import { detectOwedDirection } from '@/lib/voiceExpense';

describe('short owed questions heard by ASR', () => {
  it('accepts common confusions only as whole short questions', () => {
    for (const phrase of ['who was me', 'who owe me', 'who owns me', 'who knows me']) {
      for (const suffix of ['', ' money', ' overall', ' across groups', ' money overall']) {
        expect(detectOwedDirection(`${phrase}${suffix}?`)).toBe('owed');
      }
    }
    for (const phrase of ['who do i own', 'who do i o']) {
      for (const suffix of ['', ' money', ' overall', ' across groups']) {
        expect(detectOwedDirection(`${phrase}${suffix}`)).toBe('owe');
      }
    }
    for (const phrase of [
      'who was at dinner',
      'who knows me from work',
      'who owns me a car',
      'who do i own a house with',
    ]) {
      expect(detectOwedDirection(phrase)).toBeNull();
    }
  });
});
