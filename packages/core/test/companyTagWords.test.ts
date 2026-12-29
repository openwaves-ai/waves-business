import { expect, it } from 'vitest';

import {
  INDUSTRY_PACKS,
  LEAVE_TYPE_NAMES,
  leaveTypeLabel,
  presetTagLabel,
  TAG_WORDS,
  tagUnitLabel,
} from '../src/company';

const packs = Object.values(INDUSTRY_PACKS).flat();
const languages = ['en', 'hi', 'ta', 'ar'] as const;

it.each(languages)('names every ready-made tag and unit in %s', (l) => {
  const { labels, units } = TAG_WORDS[l] as {
    labels: Record<string, string>;
    units: Record<string, string>;
  };
  for (const p of packs) {
    expect(labels[p.label], p.label).toBeTruthy();
    if (p.unit) expect(units[p.unit], p.unit).toBeTruthy();
  }
});

it('leaves a name that a person typed alone', () => {
  const ar = TAG_WORDS.ar;
  expect(presetTagLabel(ar, { key: 'cement', label: 'Cement' })).toBe('أسمنت');
  expect(presetTagLabel(ar, { key: 'cement', label: 'Cement', addedBy: 'x' })).toBe('Cement');
  expect(presetTagLabel(ar, { key: 'cement', label: 'ACC Cement' })).toBe('ACC Cement');
  expect(tagUnitLabel(ar, 'crate')).toBe('crate');
});

it('names the starter leave types and keeps the rest as typed', () => {
  expect(leaveTypeLabel('Casual', LEAVE_TYPE_NAMES.hi)).toBe('आकस्मिक');
  expect(leaveTypeLabel('sick leave', LEAVE_TYPE_NAMES.ar)).toBe('مرضية');
  expect(leaveTypeLabel('Earned', LEAVE_TYPE_NAMES.ta)).toBe('ஈட்டிய விடுப்பு');
  expect(leaveTypeLabel('Wedding', LEAVE_TYPE_NAMES.ta)).toBe('Wedding');
});
