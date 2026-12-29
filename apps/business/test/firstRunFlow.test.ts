import { describe, expect, it } from 'vitest';

import {
  decideFirstRun,
  firstRunDisplayDecision,
  isInviteRoute,
  nameForField,
  nameFromEmail,
  shouldShowIntro,
} from '@/lib/firstRunFlow';

const ready = { groupsReady: true, groupCount: 0 };

describe('decideFirstRun', () => {
  it('shows to a new account', () => {
    expect(decideFirstRun({ seen: false, introSeen: false, ...ready })).toBe('show');
  });
  it('waits until everything has answered', () => {
    expect(decideFirstRun({ seen: null, introSeen: false, ...ready })).toBe('wait');
    expect(decideFirstRun({ seen: false, introSeen: null, ...ready })).toBe('wait');
    expect(
      decideFirstRun({ seen: false, introSeen: false, groupsReady: false, groupCount: 0 }),
    ).toBe('wait');
  });
  it('never shows twice', () => {
    expect(decideFirstRun({ seen: true, introSeen: false, ...ready })).toBe('skip');
  });
  it('marks existing accounts seen', () => {
    expect(
      decideFirstRun({ seen: false, introSeen: false, groupsReady: true, groupCount: 2 }),
    ).toBe('mark-existing');
    expect(decideFirstRun({ seen: false, introSeen: true, ...ready })).toBe('mark-existing');
  });
});

describe('time-boxed first-run wait', () => {
  it('keeps waiting when sync lands in time, then shows the new account flow', () => {
    expect(firstRunDisplayDecision('wait', false)).toBe('wait');
    expect(decideFirstRun({ seen: false, introSeen: false, ...ready })).toBe('show');
  });
});

describe('nameForField', () => {
  it('treats Guest as empty', () => {
    expect(nameForField('Guest')).toBe('');
    expect(nameForField(null)).toBe('');
    expect(nameForField(' Madan ')).toBe('Madan');
  });
});

describe('nameFromEmail', () => {
  it('reads a name from the local part', () => {
    expect(nameFromEmail('raju.k+qa@gmail.com')).toBe('Raju K');
    expect(nameFromEmail('selvi@x.in')).toBe('Selvi');
    expect(nameFromEmail('12345@x.in')).toBe('');
    expect(nameFromEmail(undefined)).toBe('');
  });
});

describe('isInviteRoute', () => {
  it('keeps the join screen and short links', () => {
    expect(isInviteRoute('/join')).toBe(true);
    expect(isInviteRoute('/r/ABC123')).toBe(false);
    expect(isInviteRoute('/')).toBe(false);
    expect(isInviteRoute('/joined')).toBe(false);
  });
});

describe('shouldShowIntro', () => {
  it('never covers the app by itself: the cards open from Settings > What Waves does', () => {
    const base = { signedIn: true, introSeen: false, flow: 'mark-existing' as const, path: '/' };
    expect(shouldShowIntro(base)).toBe(false);
    expect(shouldShowIntro({ ...base, introSeen: null })).toBe(false);
    expect(shouldShowIntro({ ...base, flow: 'skip' })).toBe(false);
  });
});
