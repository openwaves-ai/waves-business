import { beforeEach, describe, expect, it, vi } from 'vitest';

import { render, resetHarness } from './support/hookHarness';

vi.mock('react', async () => {
  const h = await import('./support/hookHarness');
  return { ...h.fakeReact, default: h.fakeReact };
});

const s = vi.hoisted(() => ({
  records: [] as { id: string; record_kind: string; data: Record<string, unknown> }[],
  del: vi.fn(async (..._a: unknown[]) => undefined),
  state: null as string | null,
}));

vi.mock('expo-crypto', () => ({ randomUUID: () => 'uuid' }));
vi.mock('../src/demo/store', () => ({
  demoStateSync: () => s.state,
  ensureDemoDecision: vi.fn(),
  parse: vi.fn(),
  subscribeDemoState: () => () => undefined,
}));
vi.mock('@/lib/auth', () => ({ useAuth: () => ({}) }));
vi.mock('@/lib/backend', () => ({ backend: {} }));
vi.mock('@/sync', () => ({ useSync: () => ({}) }));

beforeEach(() => {
  resetHarness();
  s.records = [];
  s.del.mockClear();
});

describe('useDemoKnown', () => {
  it('is known once the account has a demo decision', async () => {
    const { useDemoKnown } = await import('../src/demo/useDemoActive');
    expect(render(() => useDemoKnown(null))).toBe(false);
    s.state = null;
    expect(render(() => useDemoKnown('p1'))).toBe(false);
    s.state = 'removed';
    expect(render(() => useDemoKnown('p1'))).toBe(true);
  });
});
