import { INDUSTRY_PACKS } from '@waves/core';
import { describe, expect, it } from 'vitest';

import { STRINGS_BY_LANGUAGE } from '../src/i18n';
import { categoryName } from '../src/lib/company/labels';
import { leaveTypeLabel } from '../src/lib/company/leaveTypeLabel';
import { presetTagLabel, tagUnitLabel } from '../src/lib/company/tagWords';

const words = (l: 'en' | 'hi' | 'ta' | 'ar') => STRINGS_BY_LANGUAGE[l].company.docs.export.tagWords;
const packs = Object.values(INDUSTRY_PACKS).flat();

describe('ready-made tags', () => {
  it.each(['en', 'hi', 'ta', 'ar'] as const)('all have a name and a unit in %s', (l) => {
    for (const p of packs) {
      expect(words(l).labels[p.label], p.label).toBeTruthy();
      if (p.unit) expect(words(l).units[p.unit], p.unit).toBeTruthy();
    }
  });

  it('are shown in the language of the page', () => {
    expect(presetTagLabel(words('ar'), { key: 'cement', label: 'Cement' })).toBe('أسمنت');
    expect(presetTagLabel(words('en'), { key: 'travel', label: 'Bus / auto' })).toBe('Bus / auto');
    const view = { group: { company_tags: [{ key: 'sand', label: 'Sand' }] } } as never;
    expect(categoryName(STRINGS_BY_LANGUAGE.hi.company, view, 'sand')).toBe('रेत');
  });

  it('leave a name that a person typed alone', () => {
    const typed = { key: 'cement', label: 'Cement', addedBy: 'someone' };
    expect(presetTagLabel(words('ar'), typed)).toBe('Cement');
    expect(presetTagLabel(words('ar'), { key: 'cement', label: 'ACC Cement' })).toBe('ACC Cement');
    expect(tagUnitLabel(words('ar'), 'crate')).toBe('crate');
  });
});

describe('leave types', () => {
  const s = { leaveCasual: 'C', leaveSick: 'S', leaveEarned: 'E' };
  it('names the starter ones and keeps the rest as typed', () => {
    expect(leaveTypeLabel('Casual', s)).toBe('C');
    expect(leaveTypeLabel('sick leave', s)).toBe('S');
    expect(leaveTypeLabel('Wedding', s)).toBe('Wedding');
  });
});
