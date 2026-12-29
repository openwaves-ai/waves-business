import { afterEach, describe, expect, it } from 'vitest';

import { chosenName, displayName, setViewerProfileId, type MemberRow } from '@/data/types';

const row = (over: object) => ({ id: 'm1', profile_id: 'p1', ...over }) as unknown as MemberRow;

afterEach(() => setViewerProfileId(null));

describe('a person with no name', () => {
  it('is "You" to themself and "Someone" to everybody else', () => {
    const nameless = row({ profile: { display_name: null } });
    expect(displayName(nameless)).toBe('Someone');
    setViewerProfileId('p1');
    expect(displayName(nameless)).toBe('You');
    expect(displayName(row({ profile: { display_name: 'Guest' } }))).toBe('You');
    expect(displayName(row({ profile_id: 'p2', profile: null }))).toBe('Someone');
    expect(displayName(row({ profile_id: null, profile: null }))).toBe('Someone');
  });
  it('keeps a real name, also for the viewer', () => {
    setViewerProfileId('p1');
    expect(displayName(row({ profile: { display_name: 'Asha' } }))).toBe('Asha');
    expect(chosenName(' guest ')).toBe('');
    expect(chosenName(' Asha ')).toBe('Asha');
  });
});

describe('an owner or manager with no name', () => {
  it('reads as their role to everybody else', () => {
    expect(displayName(row({ profile_id: 'p2', role: 'admin', profile: null }))).toBe('Owner');
    expect(displayName(row({ profile_id: 'p2', role: 'manager', profile: null }))).toBe('Manager');
    // An empty label asks whether there is a name at all.
    expect(
      displayName(row({ profile_id: 'p2', role: 'admin', profile: null }), null, null, ''),
    ).toBe('');
  });
});
