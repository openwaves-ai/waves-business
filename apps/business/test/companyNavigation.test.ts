import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it, vi } from 'vitest';

import {
  companyBackRoute,
  companyBarActiveKey,
  companyBarRoute,
  isCompanyBarRoot,
  isCompanyMode,
} from '../src/lib/companyTab';
import { installTabBack } from '../src/lib/tabBack';

const G = 'g1';
const src = (path: string): string => readFileSync(join(__dirname, '../src', path), 'utf8');

describe('company mode', () => {
  const ids = [G];
  it('is on for an owner or manager of a company, off for staff and others', () => {
    expect(isCompanyMode(['group', '[id]'], G, ids, 'admin')).toBe(true);
    expect(isCompanyMode(['group', '[id]'], G, ids, 'manager')).toBe(true);
    expect(isCompanyMode(['group', '[id]'], G, ids, 'member')).toBe(false);
    expect(isCompanyMode(['group', '[id]'], 'other', ids, 'admin')).toBe(false);
  });
  for (const tab of ['team', 'payments', 'vendors', 'more']) {
    it(`${tab} tab root: Back goes to the company Home`, () => {
      const route = companyBarRoute(G, tab);
      const segments = ['group', '[id]', route.split('/').pop()!];
      expect(companyBarActiveKey(segments)).toBe(tab === 'team' ? 'team' : tab);
      expect(isCompanyBarRoot(segments)).toBe(true);
      expect(companyBackRoute(segments, G)).toBe(`/group/${G}?nav=back`);
    });
  }
  it('company Home Back leaves to Home', () => {
    expect(companyBackRoute(['group', '[id]'], G)).toBe('/');
  });
  it('header chevron and hardware Back run the same function', () => {
    const run = vi.fn();
    let override: (() => void) | null = null;
    let hardware: (() => boolean) | null = null;
    installTabBack(run, {
      setOverride: (fn) => (override = fn),
      addHardwareBack: (handler) => ((hardware = handler), { remove: vi.fn() }),
    });
    override!();
    hardware!();
    expect(run).toHaveBeenCalledTimes(2);
  });
  it('the bar installs company Back through installTabBack', () => {
    expect(src('components/AppTabBar.tsx')).toMatch(/companyBack === null/);
  });
});
