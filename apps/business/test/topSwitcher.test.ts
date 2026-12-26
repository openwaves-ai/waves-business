import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { spaceMove } from '../src/lib/spaces';
import {
  COMPANY_TINTS,
  companyTint,
  countBadge,
  familyTile,
  sheetLayout,
  switcherRows,
} from '../src/lib/topSwitcher';

const read = (f: string): string => readFileSync(join(__dirname, '../src', f), 'utf8');

describe('switcher row model', () => {
  const items = [
    { id: 'personal', title: 'Personal' },
    { id: 'a', title: 'Acme', count: 30, hasSettings: true },
    { id: 'b', title: 'Beta', count: 0 },
  ];

  it('marks only the current row active and keeps the order', () => {
    const rows = switcherRows(items, 'a');
    expect(rows.map((r) => r.id)).toEqual(['personal', 'a', 'b']);
    expect(rows.map((r) => r.active)).toEqual([false, true, false]);
  });

  it('draws a count badge only for a positive count, capped at 99+', () => {
    expect(switcherRows(items, 'a').map((r) => r.badge)).toEqual([null, '30', null]);
    expect(countBadge(100)).toBe('99+');
    expect(countBadge(undefined)).toBeNull();
  });
});

describe('sheetLayout', () => {
  it('anchors under the trigger', () => {
    expect(sheetLayout(120, 40, 800)).toMatchObject({
      anchored: true,
      top: 120,
      paddingTop: 8,
      maxHeight: 544,
    });
  });
  it('falls back to the screen top without an anchor', () => {
    expect(sheetLayout(null, 40, 800)).toMatchObject({
      anchored: false,
      top: 0,
      paddingTop: 48,
      maxHeight: 640,
    });
    expect(sheetLayout(0, 40, 800).anchored).toBe(false);
  });
});

describe('card rows', () => {
  it('gives a company a stable tint from the palette', () => {
    expect(companyTint('abc')).toBe(companyTint('abc'));
    expect(COMPANY_TINTS).toContain(companyTint('some-company-id'));
    expect(new Set(['a', 'b', 'c', 'd', 'e'].map(companyTint)).size).toBeGreaterThan(1);
  });
  it('the chosen card uses the warm picked tokens, not hex', () => {
    const src = read('components/standard/TopSwitcherSheet.tsx');
    expect(src).toContain('pickedSoft');
    expect(src).toContain('pickedAccent');
    expect(src).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  });
});

describe('family rows', () => {
  it('uses a home for family', () => {
    expect(familyTile().icon).toBe('home');
  });
});

describe('with people vs Personal money', () => {
  const items = [
    { id: 'personal', title: 'With people' },
    { id: 'money', title: 'Personal' },
    { id: 'co', title: 'Acme' },
  ];
  it('ticks only the space you are in', () => {
    expect(switcherRows(items, 'money').map((r) => r.active)).toEqual([false, true, false]);
    expect(switcherRows(items, 'personal').map((r) => r.active)).toEqual([true, false, false]);
  });
  it('choosing With people from Personal routes back to the with-people tabs', () => {
    expect(spaceMove('money', 'personal', ['(tabs)', 'me'])).toEqual({
      href: '/',
      how: 'navigate',
    });
    expect(spaceMove('money', 'personal', ['personal', 'spending'])).toEqual({
      href: '/',
      how: 'dismissTo',
    });
  });
});
