import { expect, it } from 'vitest';

import { applyPack } from '../src/lib/company/settings';
import { STRINGS_BY_LANGUAGE } from '../src/i18n';
import { categoryName } from '../src/lib/company/labels';

it('shows a ready-made tag in the language of the page', () => {
  const view = { group: { company_tags: [{ key: 'sand', label: 'Sand' }] } } as never;
  expect(categoryName(STRINGS_BY_LANGUAGE.hi.company, view, 'sand')).toBe('रेत');
  expect(categoryName(STRINGS_BY_LANGUAGE.en.company, view, 'sand')).toBe('Sand');
});

it('shows a built-in tag saved in another language, and leaves a typed name', () => {
  const view = {
    group: {
      company_tags: [
        { key: 'fuel', label: 'ईंधन' },
        { key: 'food', label: 'खाना', addedBy: 'somebody' },
      ],
    },
  } as never;
  const ar = STRINGS_BY_LANGUAGE.ar.company;
  expect(categoryName(ar, view, 'fuel')).toBe('وقود');
  expect(categoryName(ar, view, 'food')).toBe('खाना');
  expect(categoryName(ar, view, 'office')).toBe('مكتب');
  expect(categoryName(ar, view, 'repair')).toBe('إصلاحات');
});

it('adds a pack in English and keeps the stored names', () => {
  const stored = [{ key: 'fuel', label: 'ईंधन' }];
  const { tags } = applyPack(stored, 'construction', 'construction', new Set());
  expect(tags[0]).toEqual(stored[0]);
  expect(tags.find((x) => x.key === 'cement')?.label).toBe('Cement');
});
