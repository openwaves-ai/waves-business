import { describe, expect, it } from 'vitest';

import { GROUP_TAG_MAX, normaliseGroupTag } from '../src/lib/groupTypeTag';

describe('custom tag', () => {
  it('normalises: trims, collapses spaces, caps, and nulls the empty', () => {
    expect(normaliseGroupTag('  Office   offsite ')).toBe('Office offsite');
    expect(normaliseGroupTag('')).toBeNull();
    expect(normaliseGroupTag(undefined)).toBeNull();
    const long = normaliseGroupTag('x'.repeat(40));
    expect(long).toHaveLength(GROUP_TAG_MAX);
    expect(normaliseGroupTag('a'.repeat(23) + ' b')).toBe('a'.repeat(23));
  });
});
