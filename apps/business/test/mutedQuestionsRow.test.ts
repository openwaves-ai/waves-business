import { describe, expect, it } from 'vitest';

import { DEFAULT_PREFS, muteKind, mutedCount, resetMuted } from '@waves/core';

describe('muted questions row', () => {
  it('shows only while something is muted, and hides after the reset', () => {
    expect(mutedCount(DEFAULT_PREFS)).toBe(0);
    const muted = muteKind(muteKind(DEFAULT_PREFS, 'date'), 'payer');
    expect(mutedCount(muted)).toBe(2);
    expect(mutedCount(resetMuted(muted))).toBe(0);
  });

  it('counts a kind muted by repeated skips', () => {
    expect(mutedCount({ ...DEFAULT_PREFS, skips: { date: 99 } })).toBe(1);
  });
});
