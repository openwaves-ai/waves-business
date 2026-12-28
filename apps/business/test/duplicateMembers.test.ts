import { describe, expect, it } from 'vitest';

import { likelyClaim } from '../src/lib/duplicateMembersPure';

describe('likelyClaim (join prompt pre-selection)', () => {
  const claimable = [
    { memberId: 'g1', name: 'Joseph' },
    { memberId: 'g2', name: 'Vivian Anthony' },
  ];
  it('picks the placeholder a fuller name contains', () => {
    expect(likelyClaim('Salath Joseph', claimable)).toBe('g1');
  });
  it('picks a near spelling', () => {
    expect(likelyClaim('Vivin Antony', claimable)).toBe('g2');
  });
  it('selects nothing for a stranger or an empty name', () => {
    expect(likelyClaim('Priya Nair', claimable)).toBeNull();
    expect(likelyClaim('', claimable)).toBeNull();
    expect(likelyClaim(null, claimable)).toBeNull();
  });
  it('selects nothing when two placeholders fit equally', () => {
    const twins = [
      { memberId: 'a', name: 'Joseph' },
      { memberId: 'b', name: 'Joseph' },
    ];
    expect(likelyClaim('Salath Joseph', twins)).toBeNull();
  });
});
