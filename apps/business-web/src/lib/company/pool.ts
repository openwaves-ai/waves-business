'use client';

import { useEffect, useMemo, useState } from 'react';

import { materialiseVendors, poolBalance, type MirrorState } from '@waves/core';

import type { CompanyView } from '@/lib/company/view';
import { useSync } from '@/lib/sync';
import { supabase } from '@/lib/waves';

/** Every vendor entry this browser can read: payments to a vendor removed since still left the budget. */
export const linesOf = (mirror: MirrorState, groupId: string) =>
  materialiseVendors(mirror, [], { groupId, myMemberId: null, isVendor: false }).lines;

/**
 * A manager's remaining budget. The server's figure is the truth (it also counts
 * people who moved teams); until it answers, the sum of the entries this browser can read.
 */
export function usePoolBalance(
  groupId: string,
  view: CompanyView,
  managerId: string | null,
  /** Bump to refetch after a write. */
  version = 0,
): bigint | null {
  const { mirror } = useSync();
  const [server, setServer] = useState<{ key: string; balance: bigint } | null>(null);
  const key = `${groupId}:${managerId ?? ''}`;
  useEffect(() => {
    if (!managerId) return;
    let active = true;
    void supabase
      .rpc('waves_company_pool_balance', { p_group_id: groupId, p_manager_id: managerId })
      .then(({ data, error }) => {
        if (!active || error || !data) return;
        setServer({ key, balance: BigInt(String((data as { balance: string | number }).balance)) });
      });
    return () => {
      active = false;
    };
  }, [groupId, managerId, version, key]);
  const local = useMemo(
    () =>
      managerId ? poolBalance(view.entries, managerId, linesOf(mirror, groupId)).balance : null,
    [view.entries, managerId, mirror, groupId],
  );
  return (managerId && server?.key === key ? server.balance : null) ?? local;
}
