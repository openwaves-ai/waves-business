import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@sentry/nextjs', () => ({ captureException: vi.fn() }));

import type { Member } from '@waves/api-client';

import { friendlyError } from '../src/lib/errors';
import { initialOf, memberLabel } from '../src/lib/memberLabel';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');

const member = (id: string, profile_id: string | null, name: string): Member =>
  ({
    id,
    group_id: 'g1',
    profile_id,
    ghost_name: null,
    left_at: null,
    profile: { display_name: name },
  }) as unknown as Member;

describe('own rows and initials', () => {
  it('says You for your own member, with the left marker only for others', () => {
    const me = member('m1', 'p1', 'Guest');
    expect(memberLabel(me, 'p1', 'You', '(left)')).toBe('You');
    expect(memberLabel(member('m2', 'p2', 'Asha'), 'p1', 'You')).toBe('Asha');
    expect(
      memberLabel({ ...member('m2', 'p2', 'Asha'), left_at: 'x' }, 'p1', 'You', '(left)'),
    ).toBe('Asha (left)');
  });
  it('takes a whole emoji as the initial', () => {
    expect(initialOf('🍕🍕')).toBe('🍕');
    expect(initialOf('👨‍👩‍👧 family')).toBe('👨‍👩‍👧');
    expect(initialOf('  asha')).toBe('A');
    expect(initialOf('   ')).toBe('?');
  });
});

describe('error words', () => {
  const words = { fallback: 'fallback', offline: 'offline', signedOut: 'signed out' };
  it('sends a dead session to sign-in, not "try again"', () => {
    expect(friendlyError({ message: 'Invalid JWT' }, 't', words)).toBe('signed out');
    expect(friendlyError({ status: 401, message: 'x' }, 't', words)).toBe('signed out');
    expect(friendlyError({ message: 'JWT expired' }, 't', { fallback: 'fallback' })).toBe(
      'fallback',
    );
  });
  it('names the supabase transport failure and a known-offline browser', () => {
    expect(
      friendlyError({ message: 'Failed to send a request to the Edge Function' }, 't', words),
    ).toBe('offline');
    vi.stubGlobal('navigator', { onLine: false });
    expect(friendlyError({ message: 'whatever' }, 't', words)).toBe('offline');
    vi.unstubAllGlobals();
  });
});

describe('accessibility', () => {
  it('text inputs get a visible focus ring', () => {
    expect(read('../src/app/globals.css')).toMatch(
      /input:focus-visible,\s*select:focus-visible,\s*textarea:focus-visible\s*\{[^}]*outline: 2px solid/,
    );
  });
  it('negative text is dark enough on white', () => {
    const css = read('../src/app/tokens.css');
    const hex = /--w-negative-text: (#[0-9A-Fa-f]{6})/.exec(css)![1]!;
    const lum = (h: string) => {
      const c = [1, 3, 5].map((i) => Number.parseInt(h.slice(i, i + 2), 16) / 255);
      const [r, g, b] = c.map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
    };
    expect(1.05 / (lum(hex) + 0.05)).toBeGreaterThanOrEqual(4.5);
  });
});
