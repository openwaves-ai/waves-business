import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { personalActiveKey } from '../src/lib/tabBar';

const src = (p: string) => readFileSync(join(import.meta.dirname, '../src', p), 'utf8');

describe('iOS sweep fixes (Personal)', () => {
  it('Upcoming highlights Planning, like its siblings', () => {
    expect(personalActiveKey(['personal', 'upcoming'])).toBe('planning');
  });
});
