/**
 * The read side of `src/data/hooks.ts`: what each screen gets out of the mirror.
 *
 * ADR-005 moved every one of these off the network and onto the local mirror,
 * which makes them pure derivations — mirror + queue in, rows out. The hooks are
 * called here as plain functions (see `support/hookHarness.ts`), against a real
 * mirror built with `@waves/core`, so what is asserted is the number a person
 * would see: their balance on the dashboard, who they owe, which groups are
 * one-to-ones, what the trip plan holds.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { MutationKind, SyncTable } from '@waves/core';

import {
  expenseRow,
  groupRow,
  memberRow,
  mirrorOf,
  query,
  queueOf,
  render,
  resetHarness,
  resetSync,
  settlementRow,
  sync,
  syncModule,
  unmount,
  type CapturedQuery,
} from './support/hookHarness';

vi.mock('@/lib/events', () => ({ track: vi.fn(), trackFeature: vi.fn() }));
vi.mock('react', async () => {
  const harness = await import('./support/hookHarness');
  return { ...harness.fakeReact, default: harness.fakeReact };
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
vi.mock('expo-crypto', () => ({ randomUUID: () => 'uuid-fixed' }));
// `@/lib/phone` reads the device region from here; the real module pulls React Native.
vi.mock('@/i18n', () => ({ deviceCountry: () => 'IN' }));

const auth = vi.hoisted(() => ({
  value: { session: null, profile: null } as {
    session: { user: { id: string } } | null;
    profile: { id: string; country_code?: string | null } | null;
  },
}));
vi.mock('@/lib/auth', () => ({
  useAuth: () => auth.value,
  useViewerId: () => auth.value.session?.user?.id ?? null,
}));

const observability = vi.hoisted(() => ({ reportHandled: vi.fn() }));
vi.mock('@/lib/observability', () => observability);

const realtime = vi.hoisted(() => {
  interface FakeChannel {
    topic: string;
    handlers: { filter: { table: string; filter: string }; cb: () => void }[];
    subscribed: boolean;
    on: (event: string, filter: { table: string; filter: string }, cb: () => void) => FakeChannel;
    subscribe: () => FakeChannel;
  }
  const channels: FakeChannel[] = [];
  const client = {
    channel: vi.fn((topic: string) => {
      const channel: FakeChannel = {
        topic,
        handlers: [],
        subscribed: false,
        on(_event, filter, cb) {
          channel.handlers.push({ filter, cb });
          return channel;
        },
        subscribe() {
          channel.subscribed = true;
          return channel;
        },
      };
      channels.push(channel);
      return channel;
    }),
    removeChannel: vi.fn((_channel: unknown) => Promise.resolve()),
    rpc: vi.fn(),
  };
  return { channels, client };
});
vi.mock('@/lib/backend', () => ({ backend: realtime.client }));

const api = vi.hoisted(() => ({
  createGroup: vi.fn(),
  deleteGroup: vi.fn(),
  fetchBalances: vi.fn(() => Promise.resolve([])),
  fetchExpenseVersions: vi.fn(() => Promise.resolve([])),
  fetchItemClaims: vi.fn(() => Promise.resolve([])),
  fetchOpenReceipts: vi.fn(() => Promise.resolve([])),
  fetchReceipt: vi.fn(() => Promise.resolve(null)),
  fetchMemberClaims: vi.fn(() => Promise.resolve([])),
  decideMemberClaim: vi.fn(),
  recordSettlement: vi.fn(),
  leaveGroup: vi.fn(),
  updateGroup: vi.fn(),
  updateMember: vi.fn(),
  setMemberRole: vi.fn(),
  removeExpenseReceipt: vi.fn(),
}));
vi.mock('@/data/api', () => api);
vi.mock('@/lib/storage', () => ({ putImage: vi.fn(), removeRestrictedImage: vi.fn() }));
vi.mock('@/lib/image', () => ({ pickAlbumPhoto: vi.fn() }));

const hooks = await import('@/data/hooks');
const { __resetDemoStoreForTest } = await import('@/demo/store');

const ME = 'p-me';
const OWNER = 'user-me';

beforeEach(() => {
  resetHarness();
  resetSync();
  realtime.channels.length = 0;
  realtime.client.channel.mockClear();
  realtime.client.removeChannel.mockClear();
  realtime.client.rpc.mockReset();
  observability.reportHandled.mockClear();
  auth.value = { session: { user: { id: OWNER } }, profile: { id: ME } };
  // Every test here signs in as the same fixed `OWNER`; without a reset the
  // first test with zero groups would seed the demo as `active` for that id
  // once, in `@/demo/store`'s module-level cache, and every later test sharing
  // the id would then see the demo group whether or not it belongs there.
  __resetDemoStoreForTest();
});

afterEach(() => {
  unmount();
  vi.useRealTimers();
});

describe('the local-read wrapper every mirror hook returns', () => {
  it('reports loading until the mirror is hydrated, and fetching while a sync runs', () => {
    sync.hydrated = false;
    sync.status = 'syncing';
    const read = render(() => hooks.useGroups());
    expect(read.isLoading).toBe(true);
    expect(read.isFetching).toBe(true);
    expect(read.isError).toBe(false);
  });

  it('refetches by flushing the sync, never by asking the network directly', () => {
    const read = render(() => hooks.useGroups());
    read.refetch();
    expect(sync.flush).toHaveBeenCalledTimes(1);
    expect(read.isLoading).toBe(false);
    expect(read.isFetching).toBe(false);
  });
});

describe('useGroupLabeller', () => {
  // The report: a "Where does it go?" picker listing three unnamed groups as
  // "New group", "New group", "New group", because the label had no members.
  it('names an unnamed group by who else is in it, and keeps a real name', () => {
    sync.mirror = mirrorOf({
      [SyncTable.Groups]: [groupRow('g-pair', { name: null }), groupRow('g-named')],
      [SyncTable.GroupMembers]: [
        memberRow('m-me', 'g-pair', OWNER),
        memberRow('m-renny', 'g-pair', 'p-renny', {
          profile: { id: 'p-renny', display_name: 'Renny Benita', avatar_url: null },
        }),
      ],
    });
    const labelOf = render(() => hooks.useGroupLabeller());
    expect(labelOf({ id: 'g-pair', name: null })).toContain('Renny Benita');
    expect(labelOf({ id: 'g-named', name: 'Group g-named' })).toBe('Group g-named');
  });
});

describe('group lists', () => {
  beforeEach(() => {
    sync.mirror = mirrorOf({
      [SyncTable.Groups]: [
        groupRow('g-live', { created_at: '2026-01-02T00:00:00Z' }),
        groupRow('g-archived', { archived_at: '2026-01-05T00:00:00Z' }),
        groupRow('g-deleted', { deleted_at: '2026-01-06T00:00:00Z' }),
      ],
    });
  });

  it('useGroups shows only live, unarchived groups', () => {
    expect(render(() => hooks.useGroups()).data.map((g) => g.id)).toEqual(['g-live']);
  });

  it('useArchivedGroups shows the archived ones, never a deleted one', () => {
    expect(render(() => hooks.useArchivedGroups()).data.map((g) => g.id)).toEqual(['g-archived']);
  });

  it('a group created offline is listed straight away', () => {
    sync.queue = queueOf({
      id: 'm-1',
      kind: MutationKind.GroupCreate,
      scope: 'g-new',
      payload: { name: 'Goa', currency: 'INR' },
    });
    const ids = render(() => hooks.useGroups()).data.map((g) => g.id);
    expect(ids).toContain('g-new');
  });
});

describe('useHomeSummary', () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: new Date(2026, 1, 15, 12, 0, 0) });
    sync.mirror = mirrorOf({
      [SyncTable.Groups]: [
        groupRow('g-1', { created_at: '2026-01-01T00:00:00Z' }),
        groupRow('g-other', { default_currency: 'EUR' }),
        groupRow('g-empty', { created_at: '2026-02-14T08:00:00Z' }),
      ],
      [SyncTable.GroupMembers]: [
        memberRow('m1', 'g-1', ME),
        memberRow('m2', 'g-1', 'p-2'),
        memberRow('m3', 'g-1', null),
        memberRow('x1', 'g-other', 'p-2'),
        memberRow('x2', 'g-other', 'p-3'),
        memberRow('e1', 'g-empty', ME),
      ],
      [SyncTable.Expenses]: [
        // I paid 900, split three ways, this month: +600 for me, 300 of it mine.
        expenseRow('e-feb', 'g-1', {
          amount: 900n,
          payer: 'm1',
          shares: { m1: 300n, m2: 300n, m3: 300n },
          date: '2026-02-10',
          createdAt: '2026-02-10T10:00:00Z',
        }),
        // Last month, paid by m2: -300 for me, not "this month".
        expenseRow('e-jan', 'g-1', {
          amount: 600n,
          payer: 'm2',
          shares: { m1: 300n, m2: 300n },
          date: '2026-01-05',
          createdAt: '2026-01-05T10:00:00Z',
        }),
        // A dollar expense this month: my 500 is dollars, never rupees.
        expenseRow('e-usd', 'g-1', {
          amount: 1000n,
          payer: 'm2',
          shares: { m1: 500n, m2: 500n },
          currency: 'USD',
          date: '2026-02-11',
          createdAt: '2026-02-11T10:00:00Z',
        }),
        // Deleted later than anything else happened: it still counts as activity.
        expenseRow('e-gone', 'g-1', {
          amount: 50n,
          payer: 'm1',
          shares: { m1: 50n },
          date: '2026-02-12',
          createdAt: '2026-02-12T10:00:00Z',
          deletedAt: '2026-02-13T10:00:00Z',
        }),
      ],
      [SyncTable.Settlements]: [
        settlementRow('s-wait', 'g-1', {
          from: 'm2',
          to: 'm1',
          amount: 200n,
          status: 'initiated',
          initiatedAt: '2026-02-09T00:00:00Z',
        }),
      ],
    });
  });

  it('computes my balance per group in the group currency, from the mirror', () => {
    const home = render(() => hooks.useHomeSummary(ME));
    // +600 (Feb) − 300 (Jan); the unconfirmed settlement does not count yet.
    expect(home.balanceFor('g-1')).toBe(300n);
    expect(home.balanceFor('g-other')).toBe(0n);
    // Every bucket I hold counts in the headline, not only the group currency's:
    // the USD bill (no rate, a group that has not opted in) leaves me owing $5.
    // It used to be dropped, which read as "you are owed ₹3" and nothing else.
    expect(home.totals).toEqual([
      { currency: 'USD', net: -500n, owed: 0n, owing: 500n },
      { currency: 'INR', net: 300n, owed: 300n, owing: 0n },
    ]);
  });

  it('adds up my own share of this month, per currency, biggest first', () => {
    const home = render(() => hooks.useHomeSummary(ME));
    expect(home.monthSpent).toEqual([
      { currency: 'USD', amount: 500n },
      { currency: 'INR', amount: 300n },
    ]);
  });

  it('marks groups waiting on a confirmation, and those with a ledger yet', () => {
    const home = render(() => hooks.useHomeSummary(ME));
    expect(home.hasPending('g-1')).toBe(true);
    expect(home.hasPending('g-empty')).toBe(false);
    expect(home.hasLedger('g-1')).toBe(true);
    expect(home.hasLedger('g-empty')).toBe(false);
  });

  it('orders by last activity: a deletion counts, an empty group falls back to its creation', () => {
    const home = render(() => hooks.useHomeSummary(ME));
    expect(home.lastActivityFor('g-1')).toBe(Date.parse('2026-02-13T10:00:00Z'));
    expect(home.lastActivityFor('g-empty')).toBe(Date.parse('2026-02-14T08:00:00Z'));
    expect(home.lastActivityFor('nope')).toBe(0);
  });

  it('knows who is in each group', () => {
    const home = render(() => hooks.useHomeSummary(ME));
    expect(home.memberCountFor('g-1')).toBe(3);
    expect(
      home
        .membersFor('g-other')
        .map((m) => m.id)
        .sort(),
    ).toEqual(['x1', 'x2']);
    expect(home.membersFor('nope')).toEqual([]);
    expect(home.memberCountFor('nope')).toBe(0);
  });

  it('holds the balance back until the first sync of the session settles', () => {
    sync.hasSynced = false;
    sync.status = 'syncing';
    const home = render(() => hooks.useHomeSummary(ME));
    expect(home.pendingFirstSync).toBe(true);
    expect(home.isFetching).toBe(true);

    sync.status = 'offline';
    expect(render(() => hooks.useHomeSummary(ME)).pendingFirstSync).toBe(false);
  });

  it('with no profile yet, says the viewer is unknown and shows no balance', () => {
    const home = render(() => hooks.useHomeSummary(null));
    expect(home.viewerUnknown).toBe(true);
    expect(home.balanceFor('g-1')).toBe(0n);
    expect(home.totals).toEqual([]);
    home.refetch();
    expect(sync.flush).toHaveBeenCalled();
  });

  it('re-reads the month at the next local midnight, and stops on unmount', () => {
    render(() => hooks.useHomeSummary(ME));
    expect(vi.getTimerCount()).toBe(1);
    vi.advanceTimersByTime(24 * 60 * 60 * 1000);
    // The tick reschedules itself for the following midnight.
    expect(vi.getTimerCount()).toBe(1);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe('snapshots', () => {
  it('toSnapshot turns wire amounts into bigints', () => {
    const row = expenseRow('e', 'g', { amount: 900n, payer: 'a', shares: { a: 400n, b: 500n } });
    expect(hooks.toSnapshot(row as never)).toEqual({
      id: 'e',
      currency: 'INR',
      amount: 900n,
      payers: { a: 900n },
      shares: { a: 400n, b: 500n },
      date: '2026-02-01',
      deletedAt: null,
      fx: null,
    });
  });

  it('toSnapshot drops a row with no version, or an amount that is not an integer', () => {
    expect(hooks.toSnapshot({ id: 'e', currentVersion: null } as never)).toBeNull();
    const bad = expenseRow('e', 'g', { amount: 1n, payer: 'a', shares: { a: 1n } }) as {
      currentVersion: { amount: string };
    };
    bad.currentVersion.amount = '12.5';
    expect(hooks.toSnapshot(bad as never)).toBeNull();
  });

  it('toSettlementSnapshots keeps allocations and drops unreadable rows', () => {
    const good = {
      ...settlementRow('s1', 'g', { from: 'a', to: 'b', amount: 300n }),
      allocations: [{ expense_id: 'e1', amount: '300' }],
    };
    const bad = { ...settlementRow('s2', 'g', { from: 'a', to: 'b', amount: 1n }), amount: 'x' };
    const out = hooks.toSettlementSnapshots([good, bad] as never);
    expect(out).toEqual([
      {
        id: 's1',
        from: 'a',
        to: 'b',
        currency: 'INR',
        amount: 300n,
        status: 'confirmed',
        at: '2026-02-02T10:00:00Z',
        allocations: [{ expenseId: 'e1', amount: 300n }],
      },
    ]);
  });

  it('memberLookup indexes members by id and tolerates undefined', () => {
    const map = hooks.memberLookup([memberRow('a', 'g', ME)] as never);
    expect(map.get('a')?.profile_id).toBe(ME);
    expect(hooks.memberLookup(undefined).size).toBe(0);
  });
});

describe('useGroup', () => {
  beforeEach(() => {
    sync.mirror = mirrorOf({
      [SyncTable.Groups]: [
        groupRow('g-1'),
        groupRow('g-arch', { archived_at: '2026-01-05T00:00:00Z' }),
        groupRow('g-del', { deleted_at: '2026-01-05T00:00:00Z' }),
      ],
      [SyncTable.GroupMembers]: [memberRow('m1', 'g-1', ME), memberRow('m2', 'g-1', 'p-2')],
      [SyncTable.Expenses]: [
        expenseRow('old', 'g-1', {
          amount: 1n,
          payer: 'm1',
          shares: { m1: 1n },
          createdAt: '2026-01-01T00:00:00Z',
        }),
        expenseRow('new', 'g-1', {
          amount: 1n,
          payer: 'm1',
          shares: { m1: 1n },
          createdAt: '2026-02-01T00:00:00Z',
        }),
      ],
      [SyncTable.ActivityLog]: [
        { id: 'a1', group_id: 'g-1', verb: 'x', created_at: '2026-01-01T00:00:00Z' },
        { id: 'a2', group_id: 'g-1', verb: 'y', created_at: '2026-02-01T00:00:00Z' },
      ],
    });
    sync.queue = queueOf({
      id: 'q-1',
      kind: MutationKind.ExpenseCreate,
      scope: 'g-1',
      payload: {
        expenseId: 'queued',
        description: 'Cab',
        expenseDate: '2026-02-02',
        currency: 'INR',
        amount: '100',
        splitParams: { kind: 'equal', members: ['m1', 'm2'] },
        participants: ['m1', 'm2'],
        payers: { m1: '100' },
      },
    });
  });

  it('reads the group, members and newest-first activity from the mirror', () => {
    const view = render(() => hooks.useGroup('g-1'));
    expect(view.group.data?.id).toBe('g-1');
    expect(view.members.data.map((m) => m.id).sort()).toEqual(['m1', 'm2']);
    expect(view.activity.data.map((a) => a.id)).toEqual(['a2', 'a1']);
  });

  it('keeps what the server has apart from what to render', () => {
    const view = render(() => hooks.useGroup('g-1'));
    expect(view.expenses.data.map((e) => e.id)).toEqual(['new', 'old']);
    expect(view.expenses.rows.map((e) => e.id)).toContain('queued');
    expect(view.expenses.data.map((e) => e.id)).not.toContain('queued');
  });

  it('opens an archived group but not a deleted one', () => {
    expect(render(() => hooks.useGroup('g-arch')).group.data?.id).toBe('g-arch');
    expect(render(() => hooks.useGroup('g-del')).group.data).toBeNull();
  });
});

describe('invalidateGroup', () => {
  it('still refreshes the network reads when the flush fails', async () => {
    syncModule.engineFlush.mockImplementation(() => Promise.reject(new Error('offline')));
    hooks.invalidateGroup(query.client as never, 'g-9');
    await vi.waitFor(() =>
      expect(query.client.invalidateQueries).toHaveBeenCalledWith({ queryKey: ['group', 'g-9'] }),
    );
  });

  it('waits for the flush before invalidating', async () => {
    let release: () => void = () => undefined;
    syncModule.engineFlush.mockImplementation(
      () => new Promise<void>((resolve) => (release = resolve)),
    );
    hooks.invalidateGroup(query.client as never, 'g-9');
    await Promise.resolve();
    expect(query.client.invalidateQueries).not.toHaveBeenCalled();
    release();
    await vi.waitFor(() => expect(query.client.invalidateQueries).toHaveBeenCalled());
  });
});

describe('trip plan and budgets', () => {
  beforeEach(() => {
    sync.mirror = mirrorOf({
      [SyncTable.Groups]: [
        groupRow('g-1', {
          budget_minor: '500000',
          budget_currency: 'INR',
          category_budgets: {
            travel: { amountMinor: '300', currency: 'INR' },
            food: { amountMinor: '100', currency: 'INR' },
          },
          fx_rates: {
            USD: { num: '8300', den: '100', ts: '2026-02-01T00:00:00Z', source: 'manual' },
            EUR: { num: '9000', den: '100', ts: '2026-02-01T00:00:00Z', source: 'bill' },
          },
        }),
        groupRow('g-bare'),
      ],
      [SyncTable.GroupMembers]: [memberRow('m1', 'g-1', ME), memberRow('m2', 'g-1', 'p-2')],
      [SyncTable.TripPlanItems]: [
        {
          id: 'p1',
          group_id: 'g-1',
          day: '2026-03-01',
          title: 'Beach',
          position: 0,
          deleted_at: null,
          done_at: null,
        },
        {
          id: 'p2',
          group_id: 'g-1',
          day: '2026-03-01',
          title: 'Removed',
          position: 1,
          deleted_at: '2026-02-01T00:00:00Z',
          done_at: null,
        },
      ],
      [SyncTable.TripMemberBudgets]: [
        {
          id: 'b2',
          group_id: 'g-1',
          member_id: 'm2',
          amount_minor: '1000',
          currency: 'INR',
          visibility: 'group',
          deleted_at: null,
        },
      ],
    });
  });

  it('useGroupFxRates lists pinned rates by currency, as exact rationals', () => {
    expect(render(() => hooks.useGroupFxRates('g-1')).data).toEqual([
      { from: 'EUR', num: 9000n, den: 100n, ts: '2026-02-01T00:00:00Z', source: 'bill' },
      { from: 'USD', num: 8300n, den: 100n, ts: '2026-02-01T00:00:00Z', source: 'manual' },
    ]);
    expect(render(() => hooks.useGroupFxRates('g-bare')).data).toEqual([]);
  });
});

describe('network queries', () => {
  const opts = (result: unknown) => (result as CapturedQuery).options;

  it('useMemberClaims reads per group and is off for an empty id', async () => {
    const q = opts(render(() => hooks.useMemberClaims('g-1')));
    expect(q.queryKey).toEqual(['group', 'g-1', 'member-claims']);
    await q.queryFn();
    expect(api.fetchMemberClaims).toHaveBeenCalledWith('g-1');
    expect(opts(render(() => hooks.useMemberClaims(''))).enabled).toBe(false);
  });
});
