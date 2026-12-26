/**
 * Balance and Settle up are one tab. The group screen has no Settle tab; the
 * Balances tab opens on the payments to settle, then everyone's balance, and
 * every old way to settle lands there.
 */

import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { groupTabFromParam, settleHref } from '../src/lib/groupTab';

const read = (path: string): string => readFileSync(join(process.cwd(), 'src', path), 'utf8');

describe('group screen: one Balances tab', () => {
  const screen = read('app/group/[id]/index.tsx');

  it('has no Settle tab', () => {
    expect(screen).not.toMatch(/Settle = 'settle'/);
    expect(screen).not.toMatch(/Tab\.Settle/);
    expect(screen).not.toMatch(/<SettleBody/);
  });
});

describe('settle deep links map to Balances', () => {
  it('maps tab=settle and tab=balances to the Balances tab', () => {
    expect(groupTabFromParam('settle')).toBe('balances');
    expect(groupTabFromParam('balances')).toBe('balances');
    expect(groupTabFromParam('vendors')).toBe('vendors');
    expect(groupTabFromParam('photos')).toBe('photos');
    expect(groupTabFromParam(undefined)).toBe('expenses');
  });

  it('builds the settle door as the Balances tab', () => {
    expect(settleHref('g1')).toBe('/group/g1?tab=balances');
  });
});
