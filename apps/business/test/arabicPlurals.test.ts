import { describe, expect, it } from 'vitest';

import { STRINGS_BY_LANGUAGE } from '@/i18n';

/**
 * Arabic counts take a different word for one, two, 3 to 10 and 11 to 99. A missing form falls back to
 * `other` and reads wrong ("5 يوم"), so every counted text of the company screens needs all of them.
 * (`zero` may be left out: `other` is right for it.)
 */
const NEEDED = ['one', 'two', 'few', 'many', 'other'];

type Node = { readonly [key: string]: unknown };
const isNode = (v: unknown): v is Node => typeof v === 'object' && v !== null;

/** Counted texts, told apart from label maps that have an "other" entry by their English forms. */
function incomplete(ar: unknown, en: unknown, path: string): string[] {
  if (!isNode(ar) || !isNode(en)) return [];
  const keys = Object.keys(en);
  if (typeof en.other === 'string' && keys.every((k) => k === 'zero' || NEEDED.includes(k))) {
    const missing = NEEDED.filter((k) => typeof ar[k] !== 'string');
    return missing.length ? [`${path}: ${missing.join(', ')}`] : [];
  }
  return keys.flatMap((k) => incomplete(ar[k], en[k], path ? `${path}.${k}` : k));
}

describe('Arabic counts', () => {
  it('have every form', () => {
    const { ar, en } = STRINGS_BY_LANGUAGE;
    expect(incomplete(ar, en, '')).toEqual([]);
  });
});
