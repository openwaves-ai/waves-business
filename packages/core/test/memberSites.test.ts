import { describe, expect, it } from 'vitest';

import { emptyMirror, isOnSite, materialiseProjectMembers, memberSiteNames } from '../src';

describe('sites on attendance', () => {
  const sites = [
    { id: 's1', name: 'Airport' },
    { id: 's2', name: 'Mall' },
  ];
  // The app's own map, so the filter and the label can never read it the wrong way round.
  const onSites = materialiseProjectMembers(
    emptyMirror(),
    [
      ['a', ['s1', 's2']],
      ['b', ['s1']],
    ].map(([memberId, projectIds], seq) => ({
      seq,
      groupId: 'g',
      kind: 'company_member.projects_set',
      payload: { memberId, projectIds },
    })) as never,
    { groupId: 'g' },
  );

  it('names every site a person is on, and nothing for someone on none', () => {
    expect(memberSiteNames('a', sites, onSites)).toBe('Airport, Mall');
    expect(memberSiteNames('b', sites, onSites)).toBe('Airport');
    expect(memberSiteNames('c', sites, onSites)).toBe('');
  });

  it('the site filter keeps the people on that site', () => {
    expect(['a', 'b', 'c'].filter((m) => isOnSite(m, 's1', onSites))).toEqual(['a', 'b']);
    expect(['a', 'b', 'c'].filter((m) => isOnSite(m, 's2', onSites))).toEqual(['a']);
  });
});
