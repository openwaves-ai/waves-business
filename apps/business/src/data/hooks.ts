import { trackFeature } from '@/lib/events';
import { COMPANIES_ENABLED, visibleGroups } from '@/lib/companiesEnabled';
/**
 * React Query hooks + the realtime bridge.
 *
 * Balances are computed twice on purpose: the server keeps trigger-maintained
 * `group_balances`, and the client recomputes the same thing from the expense
 * rows with @waves/core. They must agree. If they ever don't, `useGroupLedger`
 * refetches the server's copy and, if it still disagrees, reports it to us —
 * trust in the number is the product (ADR-004), and a cross-check is our
 * instrument, not the group's problem to read about.
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { randomUUID } from 'expo-crypto';

import {
  computeNetBalances,
  groupMuteId,
  groupMutesScope,
  materialiseArchivedGroups,
  materialiseExpenses,
  materialiseGroup,
  materialiseGroups,
  type MirrorState,
  type QueuedMutation,
  materialiseMembers,
  materialiseSettlements,
  MutationKind,
  mutedGroupIds,
  rowsFor,
  SyncTable,
  memberSettleBuckets,
  type ExpenseSnapshot,
  type SettlementSnapshot,
  byNewest,
  toLedgerSnapshots as ledgerSnapshotsOf,
  fallbackCurrency,
  deviceTimeZone,
} from '@waves/core';

import { isDemoGroupId } from '@/demo/ids';
import { DemoWriteBlockedError } from '@/demo/guard';
import { requestDemoGate } from '@/demo/gateStore';
import { useDemoActive } from '@/demo/useDemoActive';
import { demoExpenses, demoGroupRow, demoMembers, demoSettlements } from '@/demo/fixtures';
import { useAuth, useViewerId } from '@/lib/auth';
import { reportHandled } from '@/lib/observability';
import { normaliseContactPhone } from '@/lib/phone';
import {
  expectedGroupRemaining,
  forgetExpectedGroup,
  groupMayStillArrive,
} from '@/lib/groupArrival';
import { syncEngine, useSync } from '@/sync';
import {
  createGroup,
  deleteGroup,
  fetchMemberClaims,
  decideMemberClaim,
  claimMemberAsMe,
  cancelMemberLink,
  decideMemberLink,
  fetchGroupMemberLinks,
  addCompanyPastPeople,
  fetchCompanyPastPeople,
  fetchMemberLinkCandidates,
  fetchMyMemberLinks,
  fetchGroupInvites,
  requestMemberLink,
  type LinkVerdict,
  leaveGroup,
  removeMember,
  setCompanyEmployment,
  setCompanyEmploymentType,
  updateGroup,
  updateMember,
  setMemberRole,
} from './api';
import { totalsByCurrency } from './totals';
import { activityTime } from '@/lib/groupActivityOrder';
import { previousMonthPrefix } from '@/lib/homeDashboard';
import { groupLabel, isViewer, SettlementStatus } from './types';
import type { ActivityRow, ExpenseRow, GroupRow, MemberRow, SettlementRow } from './types';

export const keys = {
  groups: ['groups'] as const,
  group: (id: string) => ['group', id] as const,
  members: (id: string) => ['group', id, 'members'] as const,
  expenses: (id: string) => ['group', id, 'expenses'] as const,
  settlements: (id: string) => ['group', id, 'settlements'] as const,
  activity: (id: string) => ['group', id, 'activity'] as const,
  balances: (id: string) => ['group', id, 'balances'] as const,
  memberClaims: (id: string) => ['group', id, 'member-claims'] as const,
  memberLinks: (id: string) => ['group', id, 'member-links'] as const,
  myMemberLinks: ['member-links', 'mine'] as const,
  groupInvites: (id: string) => ['group', id, 'invites'] as const,
  familyInvites: (id: string) => ['group', id, 'family-invites'] as const,
  myFamilyInvites: ['family-invites', 'mine'] as const,
  linkCandidates: (id: string) => ['group', id, 'link-candidates'] as const,
  memberBudgets: (id: string) => ['group', id, 'member-budgets'] as const,
  groupBudget: (id: string) => ['group', id, 'budget'] as const,
  currencyReadiness: (id: string) => ['group', id, 'currency-readiness'] as const,
};

/**
 * A mirror read, wearing the shape of a query.
 *
 * The screens were written against React Query objects, and there is no reason
 * for every one of them to learn a second vocabulary just because the rows now
 * come off the disk instead of the wire. `isLoading` means "the mirror has not
 * been read from SQLite yet" — a few milliseconds at launch — and never "we are
 * waiting for the network", because nothing here waits for the network.
 */
export interface LocalRead<T> {
  data: T;
  isLoading: boolean;
  isFetching: boolean;
  isError: false;
  refetch: () => void;
}

/** `deferred`: the data reads a deferred table (activity, captures), so it also waits for those. */
function useLocalRead<T>(data: T, deferred = false): LocalRead<T> {
  const { hydrated, deferredLoaded, status, flush } = useSync();
  return {
    data,
    isLoading: !hydrated || (deferred && !deferredLoaded),
    isFetching: status === 'syncing',
    isError: false,
    refetch: () => void flush(),
  };
}

/** Mirror groups minus company groups when companies are off (iPhone). */
function shownGroups(mirror: MirrorState, queue: readonly QueuedMutation[]): GroupRow[] {
  return visibleGroups(
    materialiseGroups(mirror, queue) as unknown as GroupRow[],
    COMPANIES_ENABLED,
  );
}

/**
 * ADR-005: the UI reads local-first, always.
 *
 * These used to be network queries, and the app was offline-first in name only
 * — the queue and the mirror were built and nothing read from them, so a phone
 * with no signal opened on an empty ledger. Rows now come from the mirror the
 * sync engine maintains; the network's only job is to fill it.
 */
export function useGroups(): LocalRead<GroupRow[]> {
  const { mirror, queue } = useSync();
  const viewerId = useViewerId();
  const realGroups = useMemo(() => shownGroups(mirror, queue), [mirror, queue]);
  // The authoritative "is this account brand new" read: this is the hook
  // every list screen calls first, Home included, so it is the one place the
  // demo decision (`demo/store.ts`) can trust `realGroups.length === 0` as
  // meaning zero groups rather than zero groups *loaded so far*.
  const demoActive = useDemoActive(viewerId, realGroups.length === 0);
  const groups = useMemo(
    () => (demoActive ? [...realGroups, demoGroupRow()] : realGroups),
    [realGroups, demoActive],
  );
  return useLocalRead(groups);
}

/**
 * Every open group's members, most recent group first — the people a spoken
 * sentence may name when the mic was not opened inside one group. Read from
 * the mirror only; the voice screen biases the recogniser towards these names.
 */
export function useAllGroupMembers(): readonly MemberRow[] {
  const { mirror, queue } = useSync();
  return useMemo(() => {
    const members: MemberRow[] = [];
    for (const group of shownGroups(mirror, queue))
      members.push(
        ...(materialiseMembers(mirror, queue, { groupId: group.id }) as unknown as MemberRow[]),
      );
    return members;
  }, [mirror, queue]);
}

// ────────────────────────────────────────────────────── group mutes ──
//
// A mute is a pin's twin (the `group_mutes` migration): its own personal scope,
// a derived row id, a soft tombstone. It only changes whether pushes about the
// group reach this person — the server suppresses them at claim time — so the
// app reads it for one thing: the switch in the group's settings.

/** Whether this person has muted the group, including a mute still queued. */
export function useGroupMuted(groupId: string): boolean {
  const { session } = useAuth();
  const ownerId = session?.user?.id ?? '';
  const { mirror, queue } = useSync();
  return useMemo(
    () => (ownerId ? mutedGroupIds(mirror, queue, { ownerId }).has(groupId) : false),
    [mirror, queue, ownerId, groupId],
  );
}

/** Mute or unmute a group's notifications for this person. Works offline:
 *  the switch flips from the queued mutation, and the flush sends it. */
export function useSetGroupMute() {
  const { mutate } = useSync();
  const { session } = useAuth();
  return useMutation({
    mutationFn: async ({ groupId, muted }: { groupId: string; muted: boolean }) => {
      const ownerId = session?.user?.id;
      if (!ownerId) throw new Error('Sign in first');
      const muteId = groupMuteId(ownerId, groupId);
      const kind = muted ? MutationKind.GroupMuteSet : MutationKind.GroupMuteClear;
      const payload = muted ? { muteId, groupId } : { muteId };
      await mutate(kind, groupMutesScope(ownerId), payload);
      return muteId;
    },
  });
}

/**
 * The archived groups, read local-first like everything else (ADR-005). These
 * are the groups `useGroups` hides; the archived screen is their only way back
 * into view, and unarchiving one (an ordinary group.update clearing
 * `archived_at`) drops it out of this list and back into `useGroups` at once.
 */
export function useArchivedGroups(): LocalRead<GroupRow[]> {
  const { mirror, queue } = useSync();
  const groups = useMemo(
    () => materialiseArchivedGroups(mirror, queue) as unknown as GroupRow[],
    [mirror, queue],
  );
  return useLocalRead(groups);
}

/** Today's local calendar month, as the `YYYY-MM` prefix `snapshot.date` uses. */
function localMonthPrefix(): string {
  return new Intl.DateTimeFormat('en-CA').format(new Date()).slice(0, 7);
}

/**
 * The current local month, kept fresh across midnight.
 *
 * The month prefix is otherwise captured in a `useMemo` that only re-runs on
 * mirror/queue changes, so a phone left on the Home screen across midnight into
 * a new month would keep filtering "this month" by the old one until something
 * else happened to sync. A timer to the next local midnight re-reads it; the
 * value only actually changes on the 1st, and returning the same string is a
 * no-op re-render. The interval is a day at most, well under the setTimeout
 * overflow ceiling.
 */
function useLocalMonthPrefix(): string {
  const [prefix, setPrefix] = useState(localMonthPrefix);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      setPrefix(localMonthPrefix());
      const now = new Date();
      const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
      timer = setTimeout(tick, nextMidnight.getTime() - now.getTime());
    };
    const now = new Date();
    const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    timer = setTimeout(tick, nextMidnight.getTime() - now.getTime());
    return () => clearTimeout(timer);
  }, []);
  return prefix;
}

/**
 * Home-screen data: my balance per group, member counts, pending confirmations.
 *
 * Every figure is computed here from mirrored rows rather than read from the
 * server's `group_balances`, so the home screen shows the same numbers with the
 * radio off as with it on — and an expense still sitting in the queue is
 * already in them, because `materialiseExpenses` replays the queue on top.
 */
/**
 * What to call a group, the way the group list calls it.
 *
 * A group with no name is named by who is in it ("You and Renny Benita"), and
 * that needs its members. `groupLabel(group)` on its own has none, so every
 * picker that called it showed each unnamed group as "New group": four identical
 * rows with nothing to tell them apart. This reads the members from the local
 * mirror, and only for the unnamed groups, since a named one never needs them.
 */
export function useGroupLabeller(): (group: Pick<GroupRow, 'id' | 'name'>) => string {
  const { mirror, queue } = useSync();
  const viewerId = useViewerId();
  const membersOfUnnamed = useMemo(() => {
    const map = new Map<string, MemberRow[]>();
    for (const group of shownGroups(mirror, queue)) {
      if (group.name?.trim()) continue;
      map.set(
        group.id,
        materialiseMembers(mirror, queue, { groupId: group.id }) as unknown as MemberRow[],
      );
    }
    return map;
  }, [mirror, queue]);
  return useCallback(
    (group: Pick<GroupRow, 'id' | 'name'>) =>
      groupLabel(group, membersOfUnnamed.get(group.id) ?? [], viewerId),
    [membersOfUnnamed, viewerId],
  );
}

export function useHomeSummary(profileId: string | null) {
  const { mirror, queue, hydrated, status, hasSynced, flush } = useSync();
  const monthPrefix = useLocalMonthPrefix();
  const realGroupsForDemo = useMemo(() => shownGroups(mirror, queue), [mirror, queue]);
  const demoActive = useDemoActive(profileId, realGroupsForDemo.length === 0);

  const summary = useMemo(() => {
    const membersByGroup = new Map<string, MemberRow[]>();
    const byGroup = new Map<string, bigint>();
    // Which currency each of those balances is in. Without it the totals below
    // are a pile of numbers with no units.
    const currencyByGroup = new Map<string, string>();
    const awaiting = new Set<string>();
    // Groups where I still hold a balance in a currency other than the group's own.
    const openOtherCurrency = new Set<string>();
    // My own share of everything dated in the current month, per currency — the
    // dashboard's "this month" slide. Summed from expense shares, not balances:
    // it is money I am on the hook for this month regardless of who has paid.
    // My month total is filtered by `monthPrefix` (the local calendar month,
    // from useLocalMonthPrefix). It has to be the local month, not the UTC one:
    // `snapshot.date` comes from `expense_date`, a local date, so a UTC prefix
    // is the wrong month for the hours either side of the 1st.
    const monthByCurrency = new Map<string, bigint>();
    // The same sum for the calendar month before, so the dashboard can say
    // whether this month's spend is running ahead of last month's or behind it.
    const lastMonthPrefix = previousMonthPrefix(monthPrefix);
    const lastMonthByCurrency = new Map<string, bigint>();
    // Groups that already have a materialised ledger (any expense or settlement).
    // A freshly imported group lands in the mirror a beat before its expenses do,
    // so its balance reads a confident 0 until they arrive; this lets the row mask
    // that amount rather than flash a wrong zero (see the dashboard's GroupRow).
    const withLedger = new Set<string>();
    // When each group's ledger last moved, for the dashboard's ordering. Not
    // the expense *date* — a receipt from last week typed in this morning is
    // this morning's activity — so this reads `created_at` on the row and the
    // settlement's own timestamps. See `groupActivityOrder`.
    const activityByGroup = new Map<string, number>();
    // My balance per real group and currency, for the headline totals: the
    // group currency's always (zero included, so a settled-up group still
    // says "settled in ₹" rather than collapsing to the device currency), and
    // any other bucket only when it holds something. The demo group never
    // lands here (see below).
    const myBuckets: (readonly [string, bigint])[] = [];

    for (const group of realGroupsForDemo) {
      const currency = group.default_currency ?? fallbackCurrency();
      membersByGroup.set(
        group.id,
        materialiseMembers(mirror, queue, { groupId: group.id }) as unknown as MemberRow[],
      );
      const settlements = materialiseSettlements(mirror, queue, {
        groupId: group.id,
      }) as unknown as SettlementRow[];

      const expenses = materialiseExpenses(mirror, queue, { groupId: group.id });
      const snapshots = expenses
        .map((expense) => toSnapshot(expense as unknown as ExpenseRow))
        .filter((snapshot): snapshot is ExpenseSnapshot => snapshot !== null);
      // What balances count: converted into the group's currency when it settles
      // in it. `snapshots` above stay as written — "this month" is what was
      // spent, in what it was spent in.
      const settleSnapshots = ledgerSnapshotsOf(snapshots, group);

      if (snapshots.length > 0 || settlements.length > 0) withLedger.add(group.id);

      // The group's own creation is the floor, not zero: a group made a minute
      // ago with nothing in it yet is the most recent thing that happened, and
      // an empty ledger would otherwise sink it to the bottom of the list on
      // the very screen its maker is looking at.
      let lastActive = activityTime(group.created_at);
      for (const expense of expenses) {
        const row = expense as unknown as ExpenseRow;
        // Deleting one is activity too, and more recent than writing it was,
        // so this takes the later of the two. Ordering a group by the creation
        // date of an expense somebody has just removed would sink it below
        // groups nobody has touched since.
        const at = Math.max(activityTime(row.created_at), activityTime(row.deleted_at));
        if (at > lastActive) lastActive = at;
      }
      for (const settlement of settlements) {
        const raised = activityTime(settlement.initiated_at);
        if (raised > lastActive) lastActive = raised;
        const confirmed = activityTime(settlement.confirmed_at);
        if (confirmed > lastActive) lastActive = confirmed;
      }
      activityByGroup.set(group.id, lastActive);

      const net = computeNetBalances(settleSnapshots, toSettlementSnapshots(settlements));
      // Never `member.profile_id === profileId`: with the profile still
      // loading that matches the first ghost, and this line is what decides
      // whose balance the dashboard shows. See `isViewer`.
      const mine = (membersByGroup.get(group.id) ?? []).find((member) =>
        isViewer(member, profileId),
      );
      if (mine) {
        // With families, the settler carries the family's balance and the rest
        // of the family none (`memberSettleView`), in every currency.
        const myBalances = memberSettleBuckets(net, group.units, mine.id).balances;
        const groupBalance = myBalances.get(currency) ?? 0n;
        byGroup.set(group.id, groupBalance);
        currencyByGroup.set(group.id, currency);
        myBuckets.push([currency, groupBalance]);
        // Every other bucket I hold here too: a ₫ bill with no rate still
        // leaves me owing ₫, and the headline total must say so.
        for (const [bucketCurrency, balance] of myBalances) {
          if (bucketCurrency === currency) continue;
          myBuckets.push([bucketCurrency, balance]);
          openOtherCurrency.add(group.id);
        }
        for (const snapshot of snapshots) {
          if (snapshot.deletedAt) continue;
          const bucket = snapshot.date.startsWith(monthPrefix)
            ? monthByCurrency
            : snapshot.date.startsWith(lastMonthPrefix)
              ? lastMonthByCurrency
              : null;
          if (!bucket) continue;
          const myShare = snapshot.shares[mine.id] ?? 0n;
          if (myShare > 0n) {
            // Key by the expense's own currency, not the group default: a USD
            // expense in an INR group holds USD minor units, and bucketing it
            // under INR would render those units labelled as rupees.
            const spendCurrency = snapshot.currency;
            bucket.set(spendCurrency, (bucket.get(spendCurrency) ?? 0n) + myShare);
          }
        }
      }

      if (settlements.some((settlement) => settlement.status === SettlementStatus.Initiated)) {
        awaiting.add(group.id);
      }
    }

    // The demo group's own card needs a real balance and a real "last
    // active" so it never looks broken — but its money is not the account's
    // money, so it is deliberately left out of `totals`/`monthSpent` below
    // (the hero's headline figures) rather than folded into them with a
    // footnote. See the demo PR for why exclude won over an "incl. demo" label.
    if (demoActive && profileId) {
      const demo = demoGroupRow();
      const demoMembersList = demoMembers(profileId);
      membersByGroup.set(demo.id, demoMembersList);
      const demoSettlementsList = demoSettlements();
      const demoExpensesList = demoExpenses();
      const demoSnapshots = demoExpensesList
        .map((expense) => toSnapshot(expense))
        .filter((snapshot): snapshot is ExpenseSnapshot => snapshot !== null);
      withLedger.add(demo.id);

      let lastActive = activityTime(demo.created_at);
      for (const expense of demoExpensesList) {
        const at = Math.max(activityTime(expense.created_at), activityTime(expense.deleted_at));
        if (at > lastActive) lastActive = at;
      }
      for (const settlement of demoSettlementsList) {
        const raised = activityTime(settlement.initiated_at);
        if (raised > lastActive) lastActive = raised;
        const confirmed = activityTime(settlement.confirmed_at);
        if (confirmed > lastActive) lastActive = confirmed;
      }
      activityByGroup.set(demo.id, lastActive);

      const demoNet = computeNetBalances(demoSnapshots, toSettlementSnapshots(demoSettlementsList));
      const mine = demoMembersList.find((member) => isViewer(member, profileId));
      if (mine) {
        byGroup.set(demo.id, demoNet.get(demo.default_currency)?.get(mine.id) ?? 0n);
        currencyByGroup.set(demo.id, demo.default_currency);
      }
    }

    // The demo group sits in `byGroup` so its own card reads correctly, but
    // never here: the hero's headline total is real money only (see the
    // comment where the demo group's entry is built, above).
    const totals = totalsByCurrency(myBuckets);

    const monthSpent = [...monthByCurrency]
      .map(([currency, amount]) => ({ currency, amount }))
      .sort((a, b) => (b.amount > a.amount ? 1 : b.amount < a.amount ? -1 : 0));

    const lastMonthSpent = [...lastMonthByCurrency].map(([currency, amount]) => ({
      currency,
      amount,
    }));

    return {
      byGroup,
      membersByGroup,
      awaiting,
      openOtherCurrency,
      totals,
      monthSpent,
      lastMonthSpent,
      withLedger,
      activityByGroup,
    };
  }, [mirror, queue, profileId, monthPrefix, realGroupsForDemo, demoActive]);

  // Memoised so the returned object keeps a stable identity across renders that
  // didn't change the underlying data. Without this every consumer got a fresh
  // object (and fresh selector closures) every render — which, on the groups
  // list, made `extraData` churn and re-render the whole FlashList each frame,
  // janking the transition when you navigated away. Identity now changes only
  // when the memoised `summary` or a sync flag actually moves.
  return useMemo(
    () => ({
      balanceFor: (groupId: string) => summary.byGroup.get(groupId) ?? 0n,
      membersFor: (groupId: string) => summary.membersByGroup.get(groupId) ?? [],
      memberCountFor: (groupId: string) => summary.membersByGroup.get(groupId)?.length ?? 0,
      hasPending: (groupId: string) => summary.awaiting.has(groupId),
      /** A non-zero balance in a currency other than the group's own. */
      hasOtherCurrencyBalance: (groupId: string) => summary.openOtherCurrency.has(groupId),
      /** Whether this group's ledger has materialised yet — false for the brief
       *  window after an import lands the group but before its expenses arrive. */
      hasLedger: (groupId: string) => summary.withLedger.has(groupId),
      /** When this group's ledger last moved, in ms. Its own creation when
       *  nothing has happened in it yet. Drives the dashboard's ordering. */
      lastActivityFor: (groupId: string) => summary.activityByGroup.get(groupId) ?? 0,
      totals: summary.totals,
      /** My share of this month's expenses, per currency, biggest first. */
      monthSpent: summary.monthSpent,
      /** My share of last calendar month's expenses, per currency. */
      lastMonthSpent: summary.lastMonthSpent,
      isLoading: !hydrated,
      isFetching: status === 'syncing',
      /**
       * The profile has not arrived, so there is no "you" to compute against.
       *
       * Distinct from `isLoading` (the mirror) and `pendingFirstSync` (the
       * server): the ledger can be hydrated and synced and still be unreadable,
       * because a balance is only meaningful from somebody's point of view. Now
       * that `isViewer` refuses to guess, that state produces *no* balance
       * rather than a ghost's — which is right, but an empty total rendered
       * confidently is its own small lie ("settled up", in green). So callers
       * hold the skeleton on this, exactly as they do on the other two.
       */
      viewerUnknown: profileId === null,
      // The mirror hydrates from disk instantly (ADR-005), but that snapshot can
      // be behind the server — a settlement that cleared your debt may only exist
      // server-side until the session's first pull lands. Painting a confident,
      // colour-coded balance from stale local data means the card can read "you
      // owe" (red) and then flip once the sync reconciles — the exact jump the
      // hero skeleton exists to hide. So the balance is only trustworthy once the
      // first sync of the session has settled. `lastSyncedAt` is in-memory and
      // starts null each launch, so it marks *this session's* first success.
      //
      // Bounded, never a hang: the provider kicks one `flush` on mount, which
      // resolves to either `lastSyncedAt` set (success) or a can't-sync status
      // (offline/metered/error). In those states there is nothing better than the
      // local snapshot, so fall through and show it at once rather than shimmer
      // forever — local-first still wins whenever the network can't answer.
      pendingFirstSync: hydrated && !hasSynced && (status === 'idle' || status === 'syncing'),
      refetch: () => void flush(),
    }),
    [summary, hydrated, status, hasSynced, flush, profileId],
  );
}

/**
 * One group, entirely from the mirror.
 *
 * `balances` is the exception and stays a network read — it is the server's
 * independently derived answer, kept only so `useGroupLedger` can notice if the
 * two ever disagree. It is allowed to be absent; a group opens without it.
 */
export function useGroup(groupId: string) {
  const { mirror, queue, hydrated, hasSynced, status } = useSync();
  const viewerId = useViewerId();
  const demo = isDemoGroupId(groupId);
  // `isNewAccount` is `false` here on purpose, not a real read of the group
  // count: this hook opens one already-known group, which on every ordinary
  // path (tap a row on Home or Groups) means `useGroups` has already made
  // the account's one-time demo decision. A deep link straight into a group
  // screen on a brand-new install is the one path that could ask first; in
  // that narrow case the demo simply does not resolve on this screen, and
  // resolves normally a moment later once Home mounts and decides for real.
  const demoActive = useDemoActive(demo ? viewerId : null, false);
  const showDemo = demo && demoActive && viewerId !== null;

  const rows = useMemo(() => {
    if (demo) {
      if (!showDemo || !viewerId) {
        return {
          group: null,
          members: [],
          everyone: [],
          settlements: [],
          activity: [],
          stored: [],
          withPending: [],
        };
      }
      const expenses = demoExpenses();
      return {
        group: demoGroupRow(),
        members: demoMembers(viewerId),
        everyone: demoMembers(viewerId),
        settlements: demoSettlements(),
        activity: [] as ActivityRow[],
        stored: expenses,
        withPending: expenses,
      };
    }
    // Build the one group we want instead of materialising and sorting every
    // group only to `.find` a single row.
    const built = materialiseGroup(mirror, queue, groupId) as unknown as GroupRow | undefined;
    // A deleted group (A49) resolves to null, so a stale deep link into it lands
    // on the "not found" state rather than a live screen.
    //
    // An archived one does not, any more. It used to, on the reasoning that
    // `materialiseGroups` hides archived trips and this should match — but those
    // are different questions. Hiding a finished trip from the dashboard is the
    // point of archiving; refusing to *open* it meant the Friends list could
    // show a balance owed inside an archived group with nowhere to go, and the
    // archive shelf in settings could only offer Unarchive, never a look. The
    // ledger was never deleted; it was only unreachable.
    const group = built && !built.deleted_at ? built : null;
    const members = materialiseMembers(mirror, queue, { groupId }) as unknown as MemberRow[];
    // Everyone who ever appeared in the group, for resolving names in the past.
    const everyone = materialiseMembers(mirror, queue, {
      groupId,
      includeLeft: true,
    }) as unknown as MemberRow[];
    const settlements = materialiseSettlements(mirror, queue, {
      groupId,
    }) as unknown as SettlementRow[];
    const activity = (
      rowsFor(mirror, SyncTable.ActivityLog, groupId) as unknown as ActivityRow[]
    ).sort(byNewest((row) => String(row.created_at)));

    // Server rows, and server rows with the queue replayed on top. Screens want
    // the second; anything checking what the server actually knows wants the
    // first, and conflating them is how a queued expense starts looking real
    // enough to reconcile against.
    const stored = (rowsFor(mirror, SyncTable.Expenses, groupId) as unknown as ExpenseRow[]).sort(
      byNewest((row) => String(row.created_at)),
    );
    const withPending = materialiseExpenses(mirror, queue, {
      groupId,
    }) as unknown as ExpenseRow[];

    return { group, members, everyone, settlements, activity, stored, withPending };
  }, [mirror, queue, groupId, demo, showDemo, viewerId]);

  // A group that is not in the mirror yet is not necessarily a group that does
  // not exist: one just joined, or a brand-new session's first sync, has not
  // been pulled. Keep the screen loading through that window rather than
  // announcing "not found" to somebody who joined a second ago.
  const found = rows.group !== null;
  const remaining = found || demo ? 0 : expectedGroupRemaining(groupId);
  const [, setTick] = useState(0);
  useEffect(() => {
    if (remaining <= 0) return;
    // Re-render when the window closes, so the wait ends even if nothing syncs.
    const timer = setTimeout(() => setTick((n) => n + 1), remaining + 50);
    return () => clearTimeout(timer);
  }, [remaining]);
  useEffect(() => {
    if (found) forgetExpectedGroup(groupId);
  }, [found, groupId]);
  const arriving =
    !demo && groupMayStillArrive({ found, hydrated, hasSynced, status, expecting: remaining > 0 });

  const localGroup = useLocalRead(rows.group);
  const group = arriving ? { ...localGroup, isLoading: true } : localGroup;
  const members = useLocalRead(rows.members);
  const everyone = useLocalRead(rows.everyone);
  const settlements = useLocalRead(rows.settlements);
  const activity = useLocalRead(rows.activity, true);
  const expenses = useLocalRead(rows.stored);

  return {
    group,
    // Who is in the group now: what every picker for a new expense, split or
    // settle-up offers.
    members,
    // Everyone who has ever been in it, people who left or were removed included.
    // For names in bills, balances and history — never for choosing who to add.
    everyone,
    // `expenses.data` is what the server has; `expenses.rows` is what to render.
    expenses: { ...expenses, rows: rows.withPending },
    settlements,
    activity,
  };
}

/**
 * Wire row → the shape the balance maths wants.
 *
 * Every one of these `BigInt(...)` calls throws a bare `SyntaxError` on a string
 * that is not an integer — an amount from an older build, a truncated payload, a
 * row overlaid from the offline queue. All of these run inside a render-time
 * `useMemo`, so a throw here is not a wrong number on one line: it unmounts the
 * screen, and because the row is on disk it does the same again on the next
 * launch. Core's `toExpenseSnapshot` already guards exactly this; these two are
 * the mobile copies that did not. A row that cannot be read is dropped instead —
 * every caller filters nulls — which is one line missing from a list rather than
 * a ledger nobody can open.
 */
export function toSnapshot(expense: ExpenseRow): ExpenseSnapshot | null {
  const version = expense.currentVersion;
  if (!version) return null;
  try {
    return {
      id: expense.id,
      currency: version.currency,
      amount: BigInt(version.amount),
      payers: Object.fromEntries(version.payers.map((row) => [row.member_id, BigInt(row.amount)])),
      shares: Object.fromEntries(version.shares.map((row) => [row.member_id, BigInt(row.amount)])),
      date: version.expense_date,
      deletedAt: expense.deleted_at,
      // Read by `toSettleExpense`, which decides whether it is a usable rate.
      fx: version.fx ?? null,
    };
  } catch {
    return null;
  }
}

export function toSettlementSnapshot(row: SettlementRow): SettlementSnapshot | null {
  try {
    return {
      id: row.id,
      from: row.from_member_id,
      to: row.to_member_id,
      currency: row.currency,
      amount: BigInt(row.amount),
      status: row.status,
      at: row.initiated_at,
      allocations: row.allocations?.map((allocation) => ({
        expenseId: allocation.expense_id,
        amount: BigInt(allocation.amount),
      })),
    };
  } catch {
    return null;
  }
}

/** `toSettlementSnapshot` over a list, minus the rows that would not read. */
export function toSettlementSnapshots(rows: readonly SettlementRow[]): SettlementSnapshot[] {
  return rows
    .map(toSettlementSnapshot)
    .filter((snapshot): snapshot is SettlementSnapshot => snapshot !== null);
}

/**
 * Pull the group, and mark stale the few things still read over the network.
 *
 * Most of what a group screen shows now comes from the mirror, so the sync is
 * the part that matters; the invalidations cover what sync does not carry —
 * the server's cross-check balances, receipts and spending.
 *
 * The invalidations wait for the flush. They used to fire alongside it, which
 * meant the refetched balances could describe the moment *before* the write
 * being invalidated for — a server snapshot one expense out of date, held
 * against a local ledger that already had it. The flush is still allowed to
 * fail; a refetch after a failed sync is merely early, not wrong.
 */
export function invalidateGroup(queryClient: QueryClient, groupId: string): void {
  void syncEngine
    .flush({ groupIds: [groupId] })
    .catch(() => undefined)
    .then(() => {
      void queryClient.invalidateQueries({ queryKey: ['group', groupId] });
      // An edit applied after the form closed (offline, or a slow sync) still
      // has to show in the open History tab.
      void queryClient.invalidateQueries({ queryKey: ['expense'] });
    });
}

// ─────────────────────────────────────────────────────────── mutations ──

/**
 * Every write below queues rather than calls.
 *
 * `mutate` persists the envelope to SQLite before it resolves and returns as
 * soon as it is on disk, so the screen can move on at the speed of the phone
 * and a force-kill on the next line still syncs. They used to call the RPCs
 * directly, which meant every one of them simply failed with no signal —
 * offline the app could read nothing and write nothing.
 *
 * The ids are generated here rather than by the database. A group has to have
 * an id the moment it exists, because the expenses queued behind it reference
 * it, and the server is told to use the one the client already chose.
 */
export function useCreateGroup() {
  const { mutate } = useSync();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async (input: Parameters<typeof createGroup>[0]) => {
      const groupId = input.groupId ?? randomUUID();
      // Always name the creator's membership id, even when the caller did not,
      // so any expense made in this group offline references a member that will
      // exist with this exact id once the create syncs (the server honours it).
      const creatorMemberId = input.creatorMemberId ?? randomUUID();
      await mutate(MutationKind.GroupCreate, groupId, {
        name: input.name?.trim() || null,
        type: input.type,
        currency: input.currency,
        emoji: input.emoji ?? null,
        simplify: input.simplify ?? true,
        photoPath: input.photoPath ?? null,
        country: input.country ?? null,
        creatorMemberId,
        creatorProfileId: profile?.id ?? null,
        creatorName: profile?.display_name ?? null,
      });
      // The server gives a new business India's time zone. Its days (joining, leave, reminders) are the owner's.
      if (input.type === 'company')
        await mutate(MutationKind.GroupUpdate, groupId, { time_zone: deviceTimeZone() }).catch(
          () => undefined,
        );
      trackFeature('group_created');
      return groupId;
    },
  });
}

type GhostInput =
  | string
  | {
      name: string;
      email?: string | null;
      phone?: string | null;
      memberId?: string;
      /** On Waves: the server adds the account rather than a placeholder. */
      profileId?: string | null;
    };

type SyncMutate = ReturnType<typeof useSync>['mutate'];

/**
 * Queue "add this person to a group" through the offline queue, so it works
 * without signal. A bare local number ("9535621101") is read in the member's
 * own region before it is queued; with no region and no country code this
 * throws PHONE_NEEDS_COUNTRY_CODE, which the screen turns into a friendly ask.
 * The id is chosen here so expenses queued behind this member can name them.
 */
export async function queueAddGhost(
  mutate: SyncMutate,
  groupId: string,
  input: GhostInput,
  accountCountry?: string | null,
): Promise<string> {
  const person = typeof input === 'string' ? { name: input } : input;
  const phone = 'phone' in person ? normaliseContactPhone(person.phone, accountCountry) : null;
  const memberId = (typeof input === 'string' ? undefined : input.memberId) ?? randomUUID();
  await mutate(MutationKind.MemberAddGhost, groupId, {
    memberId,
    name: person.name,
    email: 'email' in person ? (person.email ?? null) : null,
    phone,
    ...('profileId' in person && person.profileId ? { profileId: person.profileId } : {}),
  });
  return memberId;
}

export function useAddGhostMember(groupId: string) {
  const { mutate } = useSync();
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: GhostInput) => queueAddGhost(mutate, groupId, input, profile?.country_code),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.groupInvites(groupId) }),
  });
}

export function useUpdateGroup(groupId: string) {
  const { mutate } = useSync();
  return useMutation({
    mutationFn: (patch: Parameters<typeof updateGroup>[1]) =>
      mutate(MutationKind.GroupUpdate, groupId, patch as Record<string, unknown>),
  });
}

/**
 * `updateMember`, `setMemberRole`, `leaveGroup` and `deleteGroup` all call a
 * direct RPC rather than `mutate()` — the one choke point `touchesDemo` (and
 * `@/sync/provider`'s `mutate`) already guards, documented over `mutate`
 * itself. These four are the only writes that go around it, so each one
 * guards itself the same way: a demo group id never reaches the network,
 * and the person sees the demo sheet instead of a request that would 404.
 */
function rejectDemoWrite<T>(): Promise<T> {
  requestDemoGate();
  return Promise.reject(new DemoWriteBlockedError());
}

export function useUpdateMember(groupId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      memberId,
      patch,
    }: {
      memberId: string;
      patch: Parameters<typeof updateMember>[1];
    }) => (isDemoGroupId(groupId) ? rejectDemoWrite<void>() : updateMember(memberId, patch)),
    onSuccess: () => invalidateGroup(queryClient, groupId),
  });
}

/** Promote a member to admin, or demote back. Guards live in the RPC. */
export function useSetMemberRole(groupId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ memberId, role }: { memberId: string; role: 'admin' | 'manager' | 'member' }) =>
      isDemoGroupId(groupId) ? rejectDemoWrite<void>() : setMemberRole(memberId, role),
    onSuccess: () => invalidateGroup(queryClient, groupId),
  });
}

/**
 * Admin removes a member. Unlike leaving, the group stays on this device, so
 * there is nothing to forget: flush and refetch to pick up the member's
 * `left_at`, and the ledger recomputes with them shown as having left.
 */
export function useRemoveMember(groupId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (memberId: string) =>
      isDemoGroupId(groupId) ? rejectDemoWrite<void>() : removeMember(memberId),
    onSuccess: () => invalidateGroup(queryClient, groupId),
  });
}

/** Leaving was held back: this phone still has changes for the group that the server has not taken. */
export class LeaveUnsentError extends Error {
  readonly code = 'LEAVE_UNSENT';
  constructor() {
    super('LEAVE_UNSENT: this group has unsent changes');
    this.name = 'LeaveUnsentError';
  }
}

export function useLeaveGroup(groupId: string, onLeft?: () => void) {
  const queryClient = useQueryClient();
  const { forgetGroup, flushGroup, queue } = useSync();
  return useMutation({
    mutationFn: async (memberId: string) => {
      if (isDemoGroupId(groupId)) return rejectDemoWrite<void>();
      const pending = queue.some((item) => item.groupId === groupId);
      if (pending) {
        // A flush can resolve while offline, while retry backoff is pending, or
        // after a permanent refusal. Never commit the leave while work remains.
        if (!(await flushGroup(groupId))) throw new LeaveUnsentError();
      }
      return leaveGroup(memberId);
    },
    // Leaving hides the group server-side (RLS), so it can never be pulled again
    // to signal its removal — the client must forget it locally, or it lingers
    // on the dashboard forever. Purge the mirror first, then refresh what is left.
    onSuccess: () => {
      // Leave the group screens before the mirror update makes them render as missing.
      onLeft?.();
      // Not awaited: forgetting waits out any sync already on the wire, which
      // held the Leave button spinning for seconds after the server said yes.
      void forgetGroup(groupId).then(() => invalidateGroup(queryClient, groupId));
    },
  });
}

/**
 * Delete a group for everyone (A49). Unlike leave and archive — plain column
 * writes — this goes through `waves_delete_group`, which enforces admin-only
 * server-side (and nothing else: an unsettled group deletes too). The tombstone
 * syncs to every member and the mirror
 * filters hide it; on this device we forget it at once (like leave) so it drops
 * from the list before the pull round-trips, then flush to fetch the tombstone.
 *
 * A group whose create never reached the server (still queued, retrying or
 * refused) has nothing there to delete: the server would answer "no such
 * group". Deleting it means dropping the queued create and the group's rows on
 * this phone, which is what the person asked for.
 */
export function useDeleteGroup(groupId: string, onDeleted?: () => void) {
  const queryClient = useQueryClient();
  const { forgetGroup } = useSync();
  return useMutation({
    mutationFn: async (): Promise<'local' | 'server'> => {
      if (isDemoGroupId(groupId)) return rejectDemoWrite<'local'>();
      if (await syncEngine.isGroupUnsynced(groupId)) return 'local';
      await deleteGroup(groupId);
      return 'server';
    },
    onSuccess: (where) => {
      // Hook callbacks run before mutate-level onSuccess, which is too late for navigation.
      // Leave first: forgetting the group makes these screens render it as missing.
      onDeleted?.();
      if (where === 'local') {
        void syncEngine
          .forgetUnsyncedGroup(groupId)
          .then(async (forgot) => {
            // The create landed between the check and now: the group is on the server, so delete it there.
            if (!forgot) {
              await deleteGroup(groupId);
              await forgetGroup(groupId);
            }
          })
          .catch((error: unknown) => reportHandled(error, 'deleteGroup.unsynced'))
          .then(() => invalidateGroup(queryClient, groupId));
        return;
      }
      void forgetGroup(groupId).then(() => invalidateGroup(queryClient, groupId));
    },
  });
}

/** One currency's pinned trip rate, read off the mirrored group row. `num`/`den`
 *  are the exact rational; `from` is the currency paid in, converting to the
 *  group's own default currency. */
export interface GroupFxRateRow {
  from: string;
  num: bigint;
  den: bigint;
  /** When the rate was captured — carried through so a bill written at the
   *  trip's rate stores when that rate was taken, not when the bill was. */
  ts: string;
  source: string;
}

/** The trip's pinned rates, read off the mirrored group row (ADR-005). Keyed by
 *  the currency paid in. */
export function useGroupFxRates(groupId: string): LocalRead<GroupFxRateRow[]> {
  const { mirror, queue } = useSync();
  const rows = useMemo(() => {
    const group = materialiseGroup(mirror, queue, groupId);
    const map = group?.fx_rates ?? null;
    if (!map) return [];
    return Object.entries(map)
      .map(([from, value]) => ({
        from,
        num: BigInt(value.num),
        den: BigInt(value.den),
        ts: value.ts,
        source: value.source,
      }))
      .sort((a, b) => (a.from < b.from ? -1 : a.from > b.from ? 1 : 0));
  }, [mirror, queue, groupId]);
  return useLocalRead(rows);
}

/** Set (or clear, with a null ratio) one currency's trip rate, queued. Admin-only,
 *  enforced by the RPC. */
export function useSetGroupFxRate(groupId: string) {
  const { mutate } = useSync();
  return useMutation({
    mutationFn: (input: {
      from: string;
      num: bigint | null;
      den: bigint | null;
      source?: string;
      /** Pin only if absent (an automatic pin); the server never overwrites. */
      ifAbsent?: boolean;
    }) =>
      mutate(MutationKind.GroupFxRateSet, groupId, {
        from: input.from,
        num: input.num === null ? null : input.num.toString(),
        den: input.den === null ? null : input.den.toString(),
        source: input.source ?? 'manual',
        ...(input.ifAbsent ? { ifAbsent: true } : {}),
      }),
  });
}

// ────────────────────────── somebody asking to be somebody (ADR-006) ──

/**
 * Claims waiting on this group's admins.
 *
 * Every member asks and only admins get an answer — the function returns
 * nothing to anybody else — which is cheaper than teaching the screen who is
 * an admin, and cannot disagree with the database about it.
 */
export function useMemberClaims(groupId: string) {
  return useQuery({
    queryKey: keys.memberClaims(groupId),
    queryFn: () => fetchMemberClaims(groupId),
    enabled: groupId !== '' && !isDemoGroupId(groupId),
  });
}

/**
 * Answering one.
 *
 * Members are invalidated alongside the claims because approving *is* the
 * claim: a ghost in the list has just become a person, and a screen still
 * showing "not joined yet" next to their name is showing something that
 * stopped being true in the same call.
 */
export function useDecideMemberClaim(groupId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ claimId, approve }: { claimId: string; approve: boolean }) =>
      isDemoGroupId(groupId)
        ? rejectDemoWrite<{ ok: boolean; reason?: string; status?: string }>()
        : decideMemberClaim(claimId, approve),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: keys.memberClaims(groupId) });
      invalidateGroup(queryClient, groupId);
    },
  });
}

/**
 * Saying "this is me" about a placeholder in a group you are already in.
 * Members are invalidated for the same reason as a decision: when an admin
 * asks, it is approved in the same call.
 */
export function useClaimMemberAsMe(groupId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (memberId: string) =>
      isDemoGroupId(groupId)
        ? rejectDemoWrite<{ ok: boolean; reason?: string; status?: string }>()
        : claimMemberAsMe(memberId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: keys.memberClaims(groupId) });
      invalidateGroup(queryClient, groupId);
    },
  });
}

// ──────────── an admin saying who a placeholder is (link_placeholder_member) ──

/** The asks this group's admins are waiting on. Empty for everybody else. */
export function useGroupMemberLinks(groupId: string) {
  return useQuery({
    queryKey: keys.memberLinks(groupId),
    queryFn: () => fetchGroupMemberLinks(groupId),
    enabled: groupId !== '' && !isDemoGroupId(groupId),
  });
}

/** The asks addressed to me, for the card on Home. */
export function useMyMemberLinks(enabled = true) {
  const viewerId = useViewerId();
  return useQuery({
    queryKey: keys.myMemberLinks,
    queryFn: fetchMyMemberLinks,
    enabled: enabled && viewerId !== null,
  });
}

/** Who in a group is Invited · waiting or declined — fetched, never mirrored. */
export function useGroupInvites(groupId: string) {
  return useQuery({
    queryKey: keys.groupInvites(groupId),
    queryFn: () => fetchGroupInvites(groupId),
    enabled: groupId !== '' && !isDemoGroupId(groupId),
    retry: false,
  });
}

/** Who a placeholder could be; fetched only while the sheet is open. */
export function useMemberLinkCandidates(groupId: string, enabled: boolean) {
  return useQuery({
    queryKey: keys.linkCandidates(groupId),
    queryFn: () => fetchMemberLinkCandidates(groupId),
    enabled: enabled && groupId !== '' && !isDemoGroupId(groupId),
  });
}

/** Previous-company people to offer in a company group (online only). */
export function useCompanyPastPeople(groupId: string, enabled: boolean) {
  return useQuery({
    queryKey: ['group', groupId, 'company-past-people'] as const,
    queryFn: () => fetchCompanyPastPeople(groupId),
    enabled: enabled && groupId !== '' && !isDemoGroupId(groupId),
  });
}

export function useAddCompanyPastPeople(groupId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (sourceMemberIds: readonly string[]) =>
      addCompanyPastPeople(groupId, sourceMemberIds),
    onSuccess: () => invalidateGroup(queryClient, groupId),
  });
}

/** Asking somebody outside the group whether they are the placeholder. */
export function useRequestMemberLink(groupId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ memberId, targetProfileId }: { memberId: string; targetProfileId: string }) =>
      isDemoGroupId(groupId)
        ? rejectDemoWrite<LinkVerdict>()
        : requestMemberLink(memberId, targetProfileId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: keys.memberLinks(groupId) });
    },
  });
}

/** Taking an ask back. */
export function useCancelMemberLink(groupId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (requestId: string) =>
      isDemoGroupId(groupId) ? rejectDemoWrite<LinkVerdict>() : cancelMemberLink(requestId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: keys.memberLinks(groupId) });
      await queryClient.invalidateQueries({ queryKey: keys.groupInvites(groupId) });
    },
  });
}

/**
 * Answering an ask addressed to me. Accepting puts me in a group I may not
 * have had before, so the group list is refreshed along with the asks.
 */
export function useDecideMemberLink() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ requestId, accept }: { requestId: string; accept: boolean }) =>
      decideMemberLink(requestId, accept),
    onSuccess: async (_verdict, { accept }) => {
      await queryClient.invalidateQueries({ queryKey: keys.myMemberLinks });
      if (accept) await queryClient.invalidateQueries({ queryKey: keys.groups });
    },
  });
}

/** Owner, or the employee's manager: set (null clears) one employee's employment type. */
export function useSetEmploymentType(groupId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: Parameters<typeof setCompanyEmploymentType>[1]) =>
      isDemoGroupId(groupId) ? rejectDemoWrite<void>() : setCompanyEmploymentType(groupId, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['company-people', groupId] });
      invalidateGroup(queryClient, groupId);
    },
  });
}

export function useSetCompanyEmployment(groupId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: Parameters<typeof setCompanyEmployment>[1]) =>
      isDemoGroupId(groupId) ? rejectDemoWrite<void>() : setCompanyEmployment(groupId, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['company-people', groupId] });
      invalidateGroup(queryClient, groupId);
    },
  });
}
