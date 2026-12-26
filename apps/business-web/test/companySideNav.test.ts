import { describe, expect, it } from 'vitest';

import { readNewPerson } from '../src/lib/company/addPerson';
import { NAV_PATH, navKeyFor, sideNavKeys } from '../src/lib/company/sideNav';
import { startStrings } from '../src/lib/company/startStrings';

const base = '/c/g1';

describe('business menu', () => {
  it('lights the row a page belongs to', () => {
    expect(navKeyFor(base, base, null)).toBe('home');
    expect(navKeyFor(`${base}/team`, base, 'people')).toBe('people');
    expect(navKeyFor(`${base}/team`, base, 'work')).toBe('tasks');
    expect(navKeyFor(`${base}/team`, base, null)).toBe('attendance');
    expect(navKeyFor(`${base}/inquiries/i1`, base, null)).toBe('clients');
    expect(navKeyFor(`${base}/bills/new`, base, null)).toBe('bills');
    expect(navKeyFor(`${base}/settings`, base, null)).toBe('more');
  });

  it('is null outside the business, even for an id that starts the same', () => {
    expect(navKeyFor('/c/g10/team', base, null)).toBeNull();
    expect(navKeyFor('/settings', base, null)).toBeNull();
  });

  it('every row opens the page that lights it', () => {
    for (const key of sideNavKeys(true)) {
      const [path, query] = NAV_PATH[key].split('?');
      const seg = new URLSearchParams(query).get('seg');
      expect(navKeyFor(`${base}${path}`, base, seg)).toBe(key);
    }
  });

  it('keeps sites and budgets for the owner', () => {
    expect(sideNavKeys(true)).toContain('sites');
    expect(sideNavKeys(false)).not.toContain('sites');
  });
});

describe('adding a person', () => {
  const read = (over: object, currency = 'INR') =>
    readNewPerson({ name: 'Ravi', phone: '', wage: '', ...over }, currency);

  it('needs only a name', () => {
    expect(read({ name: '  Ravi ' })).toEqual({
      person: { name: 'Ravi', phone: null, dailyRateMinor: null },
    });
    expect(read({ name: ' ' })).toEqual({ problem: 'name' });
  });

  it('reads a bare Indian number and the wage', () => {
    expect(read({ phone: '98765 43210', wage: '850' })).toEqual({
      person: { name: 'Ravi', phone: '+919876543210', dailyRateMinor: '85000' },
    });
  });

  it('asks for a country code when the currency names no one country', () => {
    expect(read({ phone: '9876543210' }, 'USD')).toEqual({ problem: 'phone' });
  });

  it('refuses a wage that is not an amount above zero', () => {
    for (const wage of ['abc', '0', '-5']) expect(read({ wage })).toEqual({ problem: 'wage' });
  });

  it('says every sentence in all four languages', () => {
    const keys = Object.keys(startStrings.en).sort();
    for (const table of Object.values(startStrings)) {
      expect(Object.keys(table).sort()).toEqual(keys);
      expect(Object.values(table).every((v) => v.trim())).toBe(true);
    }
  });
});
