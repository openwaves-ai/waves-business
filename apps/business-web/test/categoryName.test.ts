import { describe, expect, it } from 'vitest';

import { STRINGS_BY_LANGUAGE } from '../src/i18n';
import { categoryName } from '../src/lib/company/labels';

const view = (tags: unknown) => ({ group: { company_tags: tags } }) as never;

describe('a stored category in words', () => {
  it('is in the language of the page', () => {
    expect(categoryName(STRINGS_BY_LANGUAGE.en.company, view([]), 'other')).toBe('Other');
    expect(categoryName(STRINGS_BY_LANGUAGE.ar.company, view([]), 'other')).toBe('أخرى');
  });

  it("uses the business's own name first", () => {
    const tags = [{ key: 'fuel', label: 'Diesel', icon: 'pricetag', color: '#000000' }];
    expect(categoryName(STRINGS_BY_LANGUAGE.hi.company, view(tags), 'fuel')).toBe('Diesel');
  });
});
