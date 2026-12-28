import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SyncTable } from '@waves/core';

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
  mutate: vi.fn(async (..._a: unknown[]) => undefined),
  viewer: { meId: 'm1', isAdmin: false } as Record<string, unknown>,
  album: [] as unknown[],
  expenses: [] as unknown[],
  rows: {} as Record<string, unknown[]>,
  union: vi.fn((input: Record<string, unknown>) => input),
  usage: vi.fn(async () => ({ used: 1, cap: 2 })),
  r2: true,
}));

vi.mock('@waves/core', async (orig) => ({
  ...(await orig<typeof import('@waves/core')>()),
  materialiseGroupPhotos: (_m: unknown, _q: unknown, o: { groupId: string; meId: string }) =>
    s.album.map((p) => ({ ...(p as object), seenBy: o.meId })),
  materialiseExpenses: () => s.expenses,
  rowsFor: (_m: unknown, table: string) => s.rows[table] ?? [],
  canManageGroupPhoto: (photo: { uploaderId: string }, viewer: { meId: string }) =>
    photo.uploaderId === viewer.meId,
}));
vi.mock('expo-crypto', () => ({ randomUUID: () => 'uuid-1' }));
vi.mock('@/data/api', () => ({ myStorageUsage: s.usage }));
vi.mock('@/data/familyDependents', () => ({ useFamilyViewer: () => s.viewer }));
vi.mock('@/lib/dates/day', () => ({ localDayKey: (ms: number) => `day:${ms}` }));
vi.mock('@/lib/groupPhotoGrid', () => ({ unionGroupPhotos: s.union }));
vi.mock('@/lib/storage', () => ({ r2Enabled: () => s.r2 }));
vi.mock('@/sync', () => ({ useSync: () => ({ mirror: {}, queue: [], mutate: s.mutate }) }));

const mod = await import('../src/data/groupPhotos');

function expense(id: string, extra: Record<string, unknown> = {}, version: unknown = {}) {
  return {
    id,
    deleted_at: null,
    ...extra,
    currentVersion:
      version === null
        ? null
        : {
            amount: '1250',
            currency: 'INR',
            description: 'Dinner',
            category: 'food',
            expense_date: '2026-12-01T00:00:00Z',
            payers: [{ member_id: 'm2', amount: '1250' }],
            shares: [
              { member_id: 'm1', amount: '625' },
              { member_id: 'm2', amount: '625' },
            ],
            ...(version as object),
          },
  };
}

beforeEach(() => {
  resetHarness();
  s.mutate.mockClear();
  s.union.mockClear();
  s.album = [{ id: 'p1', uploaderId: 'm1', expenseIds: ['e1'] }];
  s.expenses = [];
  s.rows = {};
  s.r2 = true;
});

describe('useGroupPhotoGrid', () => {
  it('builds bills by id (skipping deleted / versionless) and unions the grid inputs', () => {
    s.expenses = [
      expense('e1'),
      expense('e2', { deleted_at: '2026-12-02' }),
      expense('e3', {}, null),
      expense('e4', {}, { amount: 'oops', shares: [{ member_id: 'm1', amount: 'bad' }] }),
      expense('e5', {}, { description: null, currency: 'JPY', shares: [] }),
    ];
    s.rows = {
      [SyncTable.ExpenseAttachments]: [{ id: 'a1' }],
      [SyncTable.ExpenseImageEvents]: [{ id: 'i1' }],
    };
    const grid = render(() => mod.useGroupPhotoGrid('g1'));
    expect([...grid.bills.keys()]).toEqual(['e1', 'e4', 'e5']);
    expect(grid.bills.get('e1')).toMatchObject({
      title: 'Dinner',
      date: '2026-12-01',
      amountMinor: 1250n,
      minorDigits: 2,
      payerIds: ['m2'],
      myShareMinor: 625n,
    });
    expect(grid.bills.get('e4')).toMatchObject({ amountMinor: 0n, myShareMinor: 0n });
    expect(grid.bills.get('e5')).toMatchObject({ title: '', minorDigits: 0, myShareMinor: 0n });
    const input = s.union.mock.calls[0]![0] as {
      groupId: string;
      attachments: unknown[];
      imageEvents: unknown[];
      viewerId: string;
      dayOf: (iso: string) => string;
    };
    expect(input).toMatchObject({
      groupId: 'g1',
      attachments: [{ id: 'a1' }],
      imageEvents: [{ id: 'i1' }],
      viewerId: 'm1',
    });
    expect(input.dayOf('not a date')).toBe('');
    expect(input.dayOf('2026-12-01T00:00:00Z')).toBe(`day:${Date.parse('2026-12-01T00:00:00Z')}`);
  });
});
