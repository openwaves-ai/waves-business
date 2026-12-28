import { describe, expect, it } from 'vitest';
import { canAddInto, canMoveInto, moveTargets, resolveVoiceSpace } from '../src/lib/voiceSpace';

describe('voice space rules', () => {
  it('prefers launch space and accepts a saved space only while membership remains', () => {
    expect(
      resolveVoiceSpace({ launchId: 'launch', defaultId: 'saved', memberIds: new Set() }),
    ).toBe('launch');
    expect(
      resolveVoiceSpace({ launchId: null, defaultId: 'saved', memberIds: new Set(['saved']) }),
    ).toBe('saved');
    expect(resolveVoiceSpace({ launchId: null, defaultId: 'saved', memberIds: null })).toBeNull();
  });
  it('filters archived move targets and checks company/currency restrictions', () => {
    const targets = [{ id: 'from' }, { id: 'ok' }, { id: 'old', archived_at: 'y' }];
    expect(moveTargets(targets, 'from').map((x) => x.id)).toEqual(['ok']);
    expect(canAddInto({ id: 'c', type: 'company', suspended_at: 'y' }, 'member')).toBe(false);
    expect(canAddInto({ id: 'c', type: 'company' }, 'vendor')).toBe(false);
    expect(
      canMoveInto({ id: 'c', type: 'company', default_currency: 'INR' }, 'member', 'USD'),
    ).toBe(false);
  });
});
