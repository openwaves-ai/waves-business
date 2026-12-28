/**
 * Family groups (TDR A87): relationship labels on members, kids as dependents,
 * and the "for" tag on an expense. Read local-first from the mirror, written
 * through the offline queue; who may do what is the server's call (definer
 * RPCs), the helpers in `@waves/core` only decide what to offer.
 *
 * None of this touches a split, a balance or a settle-up: a dependent is not a
 * member, and a tag is a label.
 */

import { useMemo } from 'react';

import { useGroup } from '@/data/hooks';
import { isViewer } from '@/data/types';
import { useViewerId } from '@/lib/auth';

export type { MirrorDependent } from '@waves/core';

/** Who I am in this group, and whether I am one of its admins. */
export function useFamilyViewer(groupId: string): { meId: string | null; isAdmin: boolean } {
  const { members } = useGroup(groupId);
  const viewerId = useViewerId();
  return useMemo(() => {
    const me = (members.data ?? []).find((m) => isViewer(m, viewerId) && !m.left_at);
    return { meId: me?.id ?? null, isAdmin: me?.role === 'admin' };
  }, [members.data, viewerId]);
}
