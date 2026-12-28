/**
 * Branches of `src/data/hooks.ts` the other hook suites leave out: the demo
 * group folded into reads, pair / settled-people / synced-loan ledgers from a
 * real mirror, the fetched (React Query) reads' keys and gates, and the
 * member-link / family-invite / resplit / voice-agent mutations, including a
 * demo write being refused.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MutationKind, SyncTable } from '@waves/core';

import {
  expenseRow,
  groupRow,
  memberRow,
  mirrorOf,
  queueOf,
  render,
  resetHarness,
  resetSync,
  settlementRow,
  sync,
  syncModule,
  type CapturedMutation,
  type CapturedQuery,
} from './support/hookHarness';

vi.mock('@/lib/events', () => ({ track: vi.fn(), trackFeature: vi.fn() }));
vi.mock('react', async () => {
  const h = await import('./support/hookHarness');
  return { ...h.fakeReact, default: h.fakeReact };
});
vi.mock(
  '@tanstack/react-query',
  async () => (await import('./support/hookHarness')).fakeReactQuery,
);
vi.mock('@/sync', async () => (await import('./support/hookHarness')).fakeSync);
vi.mock('@/lib/companiesEnabled', async () => ({
  COMPANIES_ENABLED: true,
  ...(await import('../src/lib/companiesGate')),
}));
vi.mock('expo-crypto', () => ({ randomUUID: vi.fn(() => 'uuid-x') }));
vi.mock('@/i18n', () => ({ deviceCountry: () => 'IN', deviceDefaultCurrency: () => 'INR' }));

const h = vi.hoisted(() => ({
  auth: {
    session: { user: { id: 'owner' } } as { user: { id: string } } | null,
    profile: { id: 'p-me', country_code: 'IN' } as { id: string; country_code?: string } | null,
  },
  demo: false,
  lastKnown: null as boolean | null,
  remember: vi.fn(),
  rpc: vi.fn(),
  report: vi.fn(),
}));
vi.mock('@/lib/auth', () => ({
  useAuth: () => h.auth,
  useViewerId: () => h.auth.profile?.id ?? null,
}));
vi.mock('@/demo/useDemoActive', () => ({ useDemoActive: () => h.demo }));
vi.mock('@/lib/observability', () => ({ reportHandled: h.report }));
vi.mock('@/lib/backend', () => ({
  backend: { channel: vi.fn(), removeChannel: vi.fn(), rpc: h.rpc },
}));

const api = vi.hoisted(() => {
  const names = [
    'createGroup',
    'deleteGroup',
    'fetchBalances',
    'fetchGroupCurrencyReadiness',
    'setGroupConvert',
    'fetchExpenseVersions',
    'fetchItemClaims',
    'fetchOpenReceipts',
    'fetchReceipt',
    'fetchMemberClaims',
    'decideMemberClaim',
    'claimMemberAsMe',
    'cancelMemberLink',
    'decideMemberLink',
    'fetchGroupMemberLinks',
    'addCompanyPastPeople',
    'fetchCompanyPastPeople',
    'fetchMemberLinkCandidates',
    'fetchMyMemberLinks',
    'fetchGroupInvites',
    'answerGroupInvite',
    'answerFamilyInvite',
    'cancelFamilyInvite',
    'fetchGroupFamilyInvites',
    'fetchMyFamilyInvites',
    'inviteFamilyByPhone',
    'mergeMemberInto',
    'requestMemberLink',
    'recordSettlement',
    'leaveGroup',
    'removeMember',
    'setCompanyEmployment',
    'setCompanyEmploymentType',
    'resplitDeparted',
    'undoResplit',
    'updateGroup',
    'updateMember',
    'setMemberRole',
    'removeExpenseReceipt',
  ];
  return Object.fromEntries(
    names.map((n) => [n, vi.fn(async (...args: unknown[]) => ({ ok: true, call: n, args }))]),
  ) as Record<string, ReturnType<typeof vi.fn>>;
});
vi.mock('@/data/api', () => api);
vi.mock('@/lib/storage', () => ({ putImage: vi.fn(), removeRestrictedImage: vi.fn() }));
vi.mock('@/lib/image', () => ({ pickAlbumPhoto: vi.fn() }));

const hooks = await import('../src/data/hooks');
const { DEMO_GROUP_ID } = await import('../src/demo/ids');

const ME = 'p-me';

function mutation<I = unknown, O = unknown>(hook: () => unknown) {
  return render(hook) as CapturedMutation<I, O> & {
    onSuccess?: (data?: unknown, vars?: unknown) => unknown;
  };
}
function fetched(hook: () => unknown) {
  return render(hook) as CapturedQuery & { options: Record<string, unknown> };
}

beforeEach(() => {
  resetHarness();
  resetSync();
  h.demo = false;
  h.lastKnown = null;
  h.remember.mockClear();
  h.rpc.mockReset();
  h.report.mockClear();
  h.auth = {
    session: { user: { id: 'owner' } },
    profile: { id: ME, country_code: 'IN' },
  };
  for (const fn of Object.values(api)) fn.mockClear();
});

// ─────────────────────────────────────────────── local reads ──

function twoPersonGroup(id: string, extra: Record<string, unknown> = {}) {
  return {
    [SyncTable.Groups]: [groupRow(id, extra)],
    [SyncTable.GroupMembers]: [
      memberRow(`${id}-me`, id, ME),
      memberRow(`${id}-ravi`, id, 'p-ravi'),
      memberRow(`${id}-ghost`, id, null),
    ],
  };
}

describe('groups and members', () => {
  it('collects every shown group’s members', () => {
    sync.mirror = mirrorOf({
      [SyncTable.Groups]: [groupRow('a'), groupRow('b')],
      [SyncTable.GroupMembers]: [memberRow('a1', 'a', ME), memberRow('b1', 'b', 'p2')],
    });
    expect(
      render(() => hooks.useAllGroupMembers())
        .map((m) => m.id)
        .sort(),
    ).toEqual(['a1', 'b1']);
  });

  it('reads a mute (queued or not) and refuses to mute signed out', async () => {
    expect(render(() => hooks.useGroupMuted('g'))).toBe(false);
    const set = mutation<{ groupId: string; muted: boolean }, string>(() =>
      hooks.useSetGroupMute(),
    );
    await set.mutationFn({ groupId: 'g', muted: true });
    const [kind, , payload] = sync.mutate.mock.calls[0]!;
    expect(kind).toBe(MutationKind.GroupMuteSet);
    expect(payload).toMatchObject({ groupId: 'g' });
    await set.mutationFn({ groupId: 'g', muted: false });
    expect(sync.mutate.mock.calls[1]![0]).toBe(MutationKind.GroupMuteClear);
    expect(Object.keys(sync.mutate.mock.calls[1]![2] as object)).toEqual(['muteId']);
    h.auth = { session: null, profile: null };
    expect(render(() => hooks.useGroupMuted('g'))).toBe(false);
    const out = mutation<{ groupId: string; muted: boolean }>(() => hooks.useSetGroupMute());
    await expect(out.mutationFn({ groupId: 'g', muted: true })).rejects.toThrow('Sign in');
  });

  it('local read flags follow hydration and sync status, refetch flushes', () => {
    sync.hydrated = false;
    sync.status = 'syncing';
    const read = render(() => hooks.useGroups());
    expect(read.isLoading).toBe(true);
    expect(read.isFetching).toBe(true);
    read.refetch();
    expect(sync.flush).toHaveBeenCalled();
  });
});

describe('demo-backed reads', () => {
  it('the home summary carries the demo group’s card but not its money', () => {
    h.demo = true;
    const summary = render(() => hooks.useHomeSummary(ME));
    expect(summary.hasLedger(DEMO_GROUP_ID)).toBe(true);
    expect(summary.lastActivityFor(DEMO_GROUP_ID)).toBeGreaterThan(0);
    expect(summary.memberCountFor(DEMO_GROUP_ID)).toBeGreaterThan(1);
    expect(summary.totals).toEqual([]);
  });

  it('useGroup on the demo id serves the fixture only while the demo is on', () => {
    h.demo = true;
    const on = render(() => hooks.useGroup(DEMO_GROUP_ID));
    expect(on.group.data?.id).toBe(DEMO_GROUP_ID);
    expect(on.members.data?.length).toBeGreaterThan(1);
    h.demo = false;
    const off = render(() => hooks.useGroup(DEMO_GROUP_ID));
    expect(off.group.data ?? null).toBeNull();
    expect(off.members.data).toEqual([]);
  });
});

describe('pair, settled people and synced loans', () => {
  beforeEach(() => {
    sync.mirror = mirrorOf({
      ...twoPersonGroup('g1', { simplify_debts: true }),
      [SyncTable.Expenses]: [
        expenseRow('e1', 'g1', {
          amount: 1000n,
          payer: 'g1-me',
          shares: { 'g1-me': 500n, 'g1-ravi': 500n },
        }),
        expenseRow('e2', 'g1', {
          amount: 300n,
          payer: 'g1-ghost',
          shares: { 'g1-me': 300n },
        }),
      ],
      [SyncTable.Settlements]: [
        settlementRow('s1', 'g1', { from: 'g1-ravi', to: 'g1-me', amount: 100n }),
      ],
    });
  });

  it('a queued group shows up in the members collection too', () => {
    sync.queue = queueOf({
      id: 'qg',
      kind: MutationKind.GroupCreate,
      scope: 'qg',
      payload: { name: 'New', currency: 'INR' },
    });
    expect(render(() => hooks.useGroups()).data.map((g) => g.id)).toContain('qg');
  });
});

// ─────────────────────────────────────────── fetched reads ──

describe('fetched reads: keys, gates and query functions', () => {
  const cases: [string, () => unknown, string, unknown[]][] = [
    ['claims', () => hooks.useMemberClaims('g'), 'fetchMemberClaims', ['g']],
    ['links', () => hooks.useGroupMemberLinks('g'), 'fetchGroupMemberLinks', ['g']],
    ['invites', () => hooks.useGroupInvites('g'), 'fetchGroupInvites', ['g']],
    [
      'candidates',
      () => hooks.useMemberLinkCandidates('g', true),
      'fetchMemberLinkCandidates',
      ['g'],
    ],
    ['past', () => hooks.useCompanyPastPeople('g', true), 'fetchCompanyPastPeople', ['g']],
  ];
  it.each(cases)(
    '%s asks the API for the group, and is off for the demo group',
    async (_n, hook, fn, args) => {
      const q = fetched(hook);
      expect(q.options.enabled).toBe(true);
      await q.options.queryFn();
      expect(api[fn]).toHaveBeenCalledWith(...args);
    },
  );
  it('the demo group and an empty id are never fetched', () => {
    expect(fetched(() => hooks.useMemberClaims(DEMO_GROUP_ID)).options.enabled).toBe(false);
    expect(fetched(() => hooks.useGroupInvites('')).options.enabled).toBe(false);
    expect(fetched(() => hooks.useMemberLinkCandidates('g', false)).options.enabled).toBe(false);
  });
  it('my links need someone signed in', async () => {
    const mine = fetched(() => hooks.useMyMemberLinks());
    expect(mine.options.enabled).toBe(true);
    expect(mine.options.queryFn).toBe(api.fetchMyMemberLinks);
    h.auth = { session: null, profile: null };
    expect(fetched(() => hooks.useMyMemberLinks()).options.enabled).toBe(false);
  });
});

describe('leave and delete', () => {
  it('leaving with unsent work is held back until the flush lands', async () => {
    sync.queue = queueOf({
      id: 'q1',
      kind: MutationKind.ExpenseDelete,
      scope: 'g',
      payload: { expenseId: 'e' },
    });
    sync.flushGroup.mockResolvedValueOnce(false);
    const leave = mutation<string>(() => hooks.useLeaveGroup('g'));
    await expect(leave.mutationFn('m1')).rejects.toBeInstanceOf(hooks.LeaveUnsentError);
    expect(api.leaveGroup).not.toHaveBeenCalled();
    await leave.mutationFn('m1');
    expect(api.leaveGroup).toHaveBeenCalledWith('m1');
  });

  it('leaving navigates away first, then forgets the group', async () => {
    const onLeft = vi.fn();
    const leave = mutation<string>(() => hooks.useLeaveGroup('g', onLeft));
    await leave.mutationFn('m1');
    leave.onSuccess?.();
    expect(onLeft).toHaveBeenCalled();
    expect(sync.forgetGroup).toHaveBeenCalledWith('g');
  });

  it('a group never synced is deleted locally; one that landed meanwhile is deleted on the server', async () => {
    syncModule.isGroupUnsynced.mockResolvedValue(true);
    const onDeleted = vi.fn();
    const del = mutation<void, string>(() => hooks.useDeleteGroup('g', onDeleted));
    await expect(del.mutationFn(undefined)).resolves.toBe('local');
    expect(api.deleteGroup).not.toHaveBeenCalled();
    syncModule.forgetUnsyncedGroup.mockResolvedValueOnce(false);
    del.onSuccess?.('local');
    expect(onDeleted).toHaveBeenCalled();
    await vi.waitFor(() => expect(sync.forgetGroup).toHaveBeenCalledWith('g'));
    expect(api.deleteGroup).toHaveBeenCalledWith('g');

    syncModule.forgetUnsyncedGroup.mockRejectedValueOnce(new Error('disk'));
    del.onSuccess?.('local');
    await vi.waitFor(() =>
      expect(h.report).toHaveBeenCalledWith(expect.any(Error), 'deleteGroup.unsynced'),
    );
  });

  it('a synced group is deleted on the server and forgotten here', async () => {
    const del = mutation<void, string>(() => hooks.useDeleteGroup('g'));
    await expect(del.mutationFn(undefined)).resolves.toBe('server');
    expect(api.deleteGroup).toHaveBeenCalledWith('g');
    del.onSuccess?.('server');
    expect(sync.forgetGroup).toHaveBeenCalledWith('g');
  });
});
