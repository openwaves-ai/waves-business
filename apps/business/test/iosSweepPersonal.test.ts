import { describe, expect, it } from 'vitest';

import { personalActiveKey } from '../src/lib/tabBar';

describe('iOS sweep fixes (Personal)', () => {
  it('Upcoming highlights Planning, like its siblings', () => {
    expect(personalActiveKey(['personal', 'upcoming'])).toBe('planning');
  });
});
