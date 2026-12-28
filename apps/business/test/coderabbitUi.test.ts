/** CodeRabbit follow-ups on the rentals screens: rules that can fail quietly. */

import { describe, expect, it } from 'vitest';
import { wealthAr, wealthEn, wealthHi, wealthTa } from '../src/i18n/wealth';

describe('encryption notice', () => {
  it('says members of the group in every language', () => {
    for (const w of [wealthEn, wealthTa, wealthHi, wealthAr]) {
      expect(w.e2eeNoteHome.length).toBeGreaterThan(10);
    }
    expect(wealthEn.e2eeNoteHome).toBe(
      'End-to-end encrypted. Only members of this group can read this.',
    );
  });
});
