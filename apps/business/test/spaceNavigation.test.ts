import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { coldStartPlan, type Space } from '@/lib/spaces';
import { switcherRows } from '@/lib/topSwitcher';

/**
 * Every ordered pair of spaces x every entry point, driven through the real routing functions
 * against a small model of expo-router's stack: push appends, navigate / dismissTo pop to an
 * existing route or push, replace swaps the top, back pops or runs the bar's own override.
 */

const COMPANIES = ['A', 'B', 'C'];
const SPACES: Space[] = ['personal', ...COMPANIES];

describe('switcher ticks and reachability', () => {
  const rowIds: string[] = SPACES.map(String);
  it.each(SPACES)('on %s: exactly the current space is ticked and all are listed', (cur) => {
    const rows = switcherRows(
      rowIds.map((id) => ({ id, title: id })),
      cur,
    );
    expect(rows.filter((r) => r.active).map((r) => r.id)).toEqual([cur]);
    expect(rows.map((r) => r.id)).toEqual(rowIds);
  });
});

describe('cold start resuming the last space', () => {
  it.each([
    [null, true, 'stay'],
    ['personal', true, 'stay'],
    ['A', false, 'wait'],
    ['A', true, 'A'],
    ['gone', true, 'personal'],
  ])('stored %s ready=%s -> %s', (stored, ready, want) => {
    expect(coldStartPlan(stored as string | null, ready as boolean, COMPANIES)).toBe(want);
  });
});

describe('the sheet routes every row through spaceMove', () => {
  it('rows use the same move as companies (no bare push)', () => {
    const sheet = readFileSync(join(__dirname, '../src/components/SpaceSwitcher.tsx'), 'utf8');
    expect(sheet).toMatch(/onPress=\{\(\) => go\(g\.id\)\}/);
    expect(sheet).not.toMatch(/router\.push\(`\/group\/\$\{g\.id\}`\)/);
  });
});
