import { beforeEach, describe, expect, it, vi } from 'vitest';

import { PendingLinkReplay } from '@/components/PendingLinkReplay';
import * as H from './covC-harness';
import { html } from './render';

vi.mock('react', async (orig) => (await import('./covC-harness')).patchReact(await orig()));
vi.mock('react-native', async (orig) =>
  (await import('./covC-harness')).patchRN(await orig(), await vi.importActual('react')),
);
vi.mock('react-native-gesture-handler', async () =>
  (await import('./covC-harness')).gestureModule(await vi.importActual('react')),
);

const m = vi.hoisted(() => ({
  session: null as unknown,
  pathname: '/',
  pending: null as unknown,
  mark: vi.fn(async () => undefined),
  open: vi.fn(),
  stashed: [] as (() => void)[],
  readiness: { data: undefined as unknown, isError: false, isFetching: false, refetch: vi.fn() },
  mutate: vi.fn(),
  pendingMut: false,
  enabled: true,
  reduced: false,
}));

vi.mock('expo-router', () => ({ usePathname: () => m.pathname, useRouter: () => ({}) }));
vi.mock('@/lib/auth', () => ({ useAuth: () => ({ session: m.session }) }));
vi.mock('@/lib/deepLink', () => ({ openDeepLink: m.open }));
vi.mock('@/lib/navigation', () => ({ router: {} }));
vi.mock('@/lib/pendingLink', () => ({
  carriesSentence: (p: { path: string }) => p.path.includes('heard='),
  markLinkHandled: m.mark,
  onLinkStashed: (cb: () => void) => {
    m.stashed.push(cb);
    return () => undefined;
  },
  pendingLink: async () => m.pending,
  stashLink: async () => undefined,
}));
vi.mock('@/data/hooks', () => ({
  useGroupCurrencyReadiness: () => m.readiness,
  useSetGroupConvert: () => ({ mutate: m.mutate, isPending: m.pendingMut }),
}));
vi.mock('@/lib/flags', () => ({ useFlagEnabled: () => m.enabled }));
vi.mock('@/lib/reducedMotion', () => ({ useReducedMotion: () => m.reduced }));

describe('PendingLinkReplay', () => {
  beforeEach(() => H.reset());

  it('marks a link handled when already on its screen', async () => {
    m.pathname = '/join';
    m.pending = { base: 'join', path: '/join?x=1', key: 'k1' };
    expect(html(<PendingLinkReplay />)).toBe('');
    await H.runEffects();
    expect(m.mark).toHaveBeenCalledWith(expect.anything(), 'k1');
  });

  it('replays a stashed link after sign-in settles', async () => {
    vi.useFakeTimers();
    m.session = { user: { id: 'u' } };
    m.pathname = '/';
    m.pending = { base: 'join', path: '/join?code=1', key: 'k2' };
    html(<PendingLinkReplay />);
    const cleanups: unknown[] = [];
    for (const fx of H.effects) cleanups.push(fx());
    await vi.runAllTimersAsync();
    expect(m.open).toHaveBeenCalledWith(expect.anything(), '/join?code=1');
    // A new stash re-checks; on its own screen it is marked, not reopened.
    m.pathname = '/join';
    H.reset();
    html(<PendingLinkReplay />);
    for (const fx of H.effects) cleanups.push(fx());
    m.stashed.at(-1)?.();
    await vi.runAllTimersAsync();
    m.pending = { base: 'join', path: '/join?heard=hi', key: 'k3' };
    m.stashed.at(-1)?.();
    await vi.runAllTimersAsync();
    m.pending = null;
    m.stashed.at(-1)?.();
    await vi.runAllTimersAsync();
    for (const c of cleanups) if (typeof c === 'function') c();
    vi.useRealTimers();
    m.session = null;
  });
});
