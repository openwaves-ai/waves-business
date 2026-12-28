import { describe, expect, it } from 'vitest';

import {
  addVoice,
  dropVoice,
  EMPTY_VOICE_ADDED,
  markSeen,
  newVoiceIds,
} from '../src/lib/voiceAdded';
import { canAddInto, canMoveInto, moveTargets, resolveVoiceSpace } from '../src/lib/voiceSpace';

describe('resolveVoiceSpace', () => {
  const members = new Set(['a', 'b']);
  it('launch group beats the default', () => {
    expect(resolveVoiceSpace({ launchId: 'a', defaultId: 'b', memberIds: members })).toBe('a');
  });
  it('uses the default when there is no launch group', () => {
    expect(resolveVoiceSpace({ launchId: null, defaultId: 'b', memberIds: members })).toBe('b');
  });
  it('ignores a default the viewer left, or one not yet loaded', () => {
    expect(resolveVoiceSpace({ launchId: null, defaultId: 'z', memberIds: members })).toBeNull();
    expect(resolveVoiceSpace({ launchId: null, defaultId: 'b', memberIds: null })).toBeNull();
  });
});

describe('moveTargets', () => {
  it('lists other open spaces only', () => {
    const rows = [{ id: 'a' }, { id: 'b' }, { id: 'c', archived_at: 'x' }];
    expect(moveTargets(rows, 'a').map((r) => r.id)).toEqual(['b']);
  });
});

describe('canMoveInto', () => {
  const group = { id: 'g', type: 'trip', default_currency: 'INR' };
  const company = { id: 'c', type: 'company', default_currency: 'INR' };
  it('needs an active, non-vendor membership', () => {
    expect(canMoveInto(group, 'member', 'INR')).toBe(true);
    expect(canMoveInto(group, null, 'INR')).toBe(false);
    expect(canMoveInto(company, 'vendor', 'INR')).toBe(false);
  });
  it('refuses archived, suspended and demo spaces', () => {
    expect(canMoveInto({ ...group, archived_at: 'x' }, 'admin', 'INR')).toBe(false);
    expect(canMoveInto({ ...company, suspended_at: 'x' }, 'admin', 'INR')).toBe(false);
    expect(canMoveInto({ ...group, isDemo: true }, 'admin', 'INR')).toBe(false);
  });
  it('needs the same currency where a rate would be needed', () => {
    expect(canMoveInto(company, 'member', 'USD')).toBe(false);
    expect(canMoveInto(company, 'member', 'INR')).toBe(true);
  });
});

describe('new voice count', () => {
  it('counts unseen entries, clears on open, ignores other spaces and gone ones', () => {
    let s = addVoice(EMPTY_VOICE_ADDED, 'g1', ['e1', 'e2'], 100);
    s = addVoice(s, 'g2', ['e3'], 110);
    expect(newVoiceIds(s, 'g1')).toEqual(['e1', 'e2']);
    expect(newVoiceIds(s, 'g1', new Set(['e1']))).toEqual(['e1']);
    s = markSeen(s, 'g1', 120);
    expect(newVoiceIds(s, 'g1')).toEqual([]);
    expect(newVoiceIds(s, 'g2')).toEqual(['e3']);
    s = addVoice(s, 'g1', ['e4'], 130);
    expect(newVoiceIds(s, 'g1')).toEqual(['e4']);
    expect(newVoiceIds(dropVoice(s, 'e4'), 'g1')).toEqual([]);
  });
});

describe('blocker rules', () => {
  it('5: a default must pass the can-add check', () => {
    const company = { id: 'c', type: 'company' };
    expect(canAddInto(company, 'member')).toBe(true);
    expect(canAddInto(company, 'vendor')).toBe(false);
    expect(canAddInto({ ...company, slot_lapsed_at: 'x' }, 'admin')).toBe(false);
    expect(canAddInto({ ...company, isDemo: true }, 'admin')).toBe(false);
    expect(canAddInto(company, null)).toBe(false);
    // a default that fails is not in the addable set, so the launch/none path stands
    expect(
      resolveVoiceSpace({ launchId: null, defaultId: 'c', memberIds: new Set(['g']) }),
    ).toBeNull();
  });
});
