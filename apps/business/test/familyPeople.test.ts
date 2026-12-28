/**
 * Family groups (TDR A87): the words for relationships, dependents and the
 * expense "for" tag, as the Members list, the member page and the feed show them.
 */

import { describe, expect, it } from 'vitest';

import { familyPeopleAr, familyPeopleEn, familyPeopleTa } from '../src/i18n/family';

describe('translations', () => {
  it('translate the sentences rather than repeat the English', () => {
    expect(familyPeopleTa.sheetBody).not.toBe(familyPeopleEn.sheetBody);
    expect(familyPeopleAr.forHint).not.toBe(familyPeopleEn.forHint);
  });
});
