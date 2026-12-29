import { expect, it } from 'vitest';

import { STRINGS_BY_LANGUAGE } from '../src/i18n';
import { categoryName } from '../src/lib/company/labels';

it('shows a ready-made tag in the language of the page', () => {
  const view = { group: { company_tags: [{ key: 'sand', label: 'Sand' }] } } as never;
  expect(categoryName(STRINGS_BY_LANGUAGE.hi.company, view, 'sand')).toBe('रेत');
  expect(categoryName(STRINGS_BY_LANGUAGE.en.company, view, 'sand')).toBe('Sand');
});
