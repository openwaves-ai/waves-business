/**
 * Repeating group expenses (a flat's monthly rent), read local-first and written
 * through the offline queue like the trip plan.
 *
 * The rule is the only thing the phone writes. The expenses it produces are
 * posted by the server generator on their dates, so a rule made on one phone can
 * never double-post when another comes back online; `useRecurringCatchUp` just
 * asks the server to run that same generator for this person's groups when the
 * app opens, so nothing waits on the schedule.
 */

import { useMemo } from 'react';

import {
  groupRecurringFromRow,
  materialiseGroupRecurring,
  materialiseMembers,
  type GroupRecurringRule,
} from '@waves/core';

import { todayIso } from '@/data/personal';
import { isViewer, type MemberRow } from '@/data/types';
import { useAuth } from '@/lib/auth';
import { useSync } from '@/sync';

/** The group's repeating rules, newest first, with queued changes shown. */
export function useGroupRecurring(groupId: string): {
  readonly rules: readonly GroupRecurringRule[];
  readonly isLoading: boolean;
} {
  const { mirror, queue, hydrated } = useSync();
  const { profile } = useAuth();
  const rules = useMemo(() => {
    const myMemberId =
      (materialiseMembers(mirror, queue, { groupId }) as unknown as MemberRow[]).find(
        (member) => isViewer(member, profile?.id) && member.left_at === null,
      )?.id ?? null;
    return materialiseGroupRecurring(mirror, queue, { groupId, myMemberId, today: todayIso() }).map(
      (row) => groupRecurringFromRow(row as never),
    );
  }, [mirror, queue, groupId, profile?.id]);
  return { rules, isLoading: !hydrated };
}
