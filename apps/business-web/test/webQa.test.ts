import { describe, expect, it, vi } from 'vitest';

import type { ActivityRow, Member } from '@waves/api-client';
import { currentFlash, dismissFlash, showFlash } from '../src/lib/flash';
import { memberLabel } from '../src/lib/memberLabel';

const actor = (id: string, profile_id: string | null, name: string) => ({
  id,
  profile_id,
  ghost_name: null,
  profile: { display_name: name },
});

const row = (over: Partial<ActivityRow>): ActivityRow => ({
  id: 'a1',
  group_id: 'g1',
  actor_member_id: 'm1',
  actor: actor('m1', 'p1', 'Me'),
  verb: 'added',
  object_type: 'expense',
  object_id: 'e1',
  payload: {},
  created_at: '2026-11-26T10:00:00Z',
  ...over,
});

describe('flash message (bug 7)', () => {
  it('holds a message with an undo until dismissed', () => {
    const run = vi.fn();
    showFlash({ message: 'Expense deleted', undo: { label: 'Undo', run } });
    expect(currentFlash()?.message).toBe('Expense deleted');
    dismissFlash();
    expect(currentFlash()).toBeNull();
  });
});

describe('own name (bug 8)', () => {
  it('says You for my row even when the profile name is Guest', () => {
    const me = { profile_id: 'p1', ghost_name: null, profile: { display_name: 'Guest' } };
    expect(memberLabel(me as unknown as Member, 'p1', 'You')).toBe('You');
    expect(memberLabel(me as unknown as Member, 'p2', 'You')).toBe('Guest');
  });
});
