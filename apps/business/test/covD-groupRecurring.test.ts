import { beforeEach, describe, expect, it, vi } from 'vitest';

import { render, resetHarness } from './support/hookHarness';

vi.mock('react', async () => {
  const h = await import('./support/hookHarness');
  return { ...h.fakeReact, default: h.fakeReact };
});
vi.mock(
  '@tanstack/react-query',
  async () => (await import('./support/hookHarness')).fakeReactQuery,
);

const s = vi.hoisted(() => ({
  mirror: {} as unknown,
  queue: [] as unknown[],
  hydrated: true,
  mutate: vi.fn(async (..._a: unknown[]) => undefined),
  flush: vi.fn(async (..._a: unknown[]) => undefined),
  engineHydrated: true,
  members: {} as Record<string, unknown[]>,
  rules: {} as Record<string, unknown[]>,
  groups: [] as Record<string, unknown>[],
  group: null as Record<string, unknown> | null,
  rpc: vi.fn(),
  report: vi.fn(),
  reminders: vi.fn(async (..._a: unknown[]) => undefined),
  appListener: null as null | ((next: string) => void),
  remove: vi.fn(),
  replan: vi.fn(),
  auth: { session: { user: { id: 'u1' } }, profile: { id: 'p1' } } as Record<string, unknown>,
}));

vi.mock('@waves/core', async (orig) => ({
  ...(await orig<typeof import('@waves/core')>()),
  materialiseMembers: (_m: unknown, _q: unknown, o: { groupId: string }) =>
    s.members[o.groupId] ?? [],
  materialiseGroupRecurring: (_m: unknown, _q: unknown, o: { groupId: string }) =>
    s.rules[o.groupId] ?? [],
  groupRecurringFromRow: (row: unknown) => row,
  materialiseGroup: () => s.group,
  materialiseGroups: () => s.groups,
}));
vi.mock('expo-crypto', () => ({
  CryptoDigestAlgorithm: { MD5: 'MD5' },
  digestStringAsync: vi.fn(async (_a: string, seed: string) => `hex(${seed})`),
}));
vi.mock('react-native', () => ({
  AppState: {
    addEventListener: (_e: string, fn: (next: string) => void) => {
      s.appListener = fn;
      return { remove: s.remove };
    },
  },
}));
vi.mock('@/data/personal', () => ({ todayIso: () => '2026-12-17' }));
vi.mock('@/lib/auth', () => ({ useAuth: () => s.auth }));
vi.mock('@/lib/backend', () => ({ authedRpc: s.rpc }));
vi.mock('@/i18n', () => ({
  fill: (v: string, vars: Record<string, string>) =>
    v.replace(/\{(\w+)\}/g, (_x, k: string) => vars[k] ?? ''),
  useStrings: () => ({
    locale: 'en',
    t: {
      household: {
        reminderToday: 'Today: {bill}',
        reminderAhead: 'Soon: {bill}',
        reminderBody: '{amount} in {group}',
      },
    },
  }),
}));
vi.mock('@/lib/householdBillReminders', () => ({ syncBillReminders: s.reminders }));
vi.mock('@/lib/observability', () => ({ reportHandled: s.report }));
vi.mock('@/sync', () => ({
  useSync: () => ({
    mirror: s.mirror,
    queue: s.queue,
    hydrated: s.hydrated,
    mutate: s.mutate,
    flush: s.flush,
  }),
  syncEngine: {
    getState: () => ({ mirror: s.mirror, queue: s.queue, hydrated: s.engineHydrated }),
  },
}));

const mod = await import('../src/data/groupRecurring');

const me = { id: 'm1', profile_id: 'p1', left_at: null };
const other = { id: 'm2', profile_id: 'p2', left_at: null };

beforeEach(() => {
  resetHarness();
  s.hydrated = true;
  s.engineHydrated = true;
  s.members = { g1: [me, other] };
  s.rules = { g1: [{ id: 'r1', payer: 'm1', groupId: 'g1' }] };
  s.groups = [{ id: 'g1', type: 'couple', name: 'Home' }];
  s.group = { id: 'g1', ledger_mode: 'split' };
  s.mutate.mockClear();
  s.flush.mockClear();
  s.rpc.mockReset();
  s.report.mockClear();
  s.reminders.mockClear();
  s.replan.mockClear();
  s.remove.mockClear();
  s.auth = { session: { user: { id: 'u1' } }, profile: { id: 'p1' } };
});

describe('useGroupRecurring', () => {
  it('returns the materialised rules and the loading flag from hydration', () => {
    expect(render(() => mod.useGroupRecurring('g1'))).toEqual({
      rules: [{ id: 'r1', payer: 'm1', groupId: 'g1' }],
      isLoading: false,
    });
    s.hydrated = false;
    expect(render(() => mod.useGroupRecurring('g1')).isLoading).toBe(true);
  });
});
