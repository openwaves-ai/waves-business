// @vitest-environment happy-dom
import { act, cleanup, render, screen } from '@testing-library/react';
import { Profiler } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const invoke = vi.hoisted(() => vi.fn());
vi.mock('@/lib/waves', () => ({ supabase: { functions: { invoke } } }));
vi.mock('@/lib/auth', () => ({ useAuth: () => ({ profileId: 'p1' }) }));
const { SyncProvider, useSync } = await import('../../../src/lib/sync');

const drawn = vi.fn();
function Names() {
  const { mirror } = useSync();
  return <p>{Object.keys(mirror.tables.groups).join(',') || 'nothing'}</p>;
}
const answer = (memberOf: string[], changes: unknown[] = []) => ({
  data: { outcomes: [], changes, cursors: { g1: 1 }, hasMore: false, memberOf },
  error: null,
});
const tick = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

beforeEach(() => {
  vi.useFakeTimers();
  invoke.mockReset();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

it('takes a business away from an open tab when its reader is removed', async () => {
  const row = { table: 'groups', groupId: 'g1', seq: 1, row: { id: 'g1' } };
  invoke.mockResolvedValueOnce(answer(['g1'], [row])).mockResolvedValue(answer(['g1']));
  render(
    <SyncProvider>
      <Profiler id="names" onRender={drawn}>
        <Names />
      </Profiler>
    </SyncProvider>,
  );
  await tick(0);
  expect(screen.getByText('g1')).toBeTruthy();

  const before = drawn.mock.calls.length;
  await tick(20_000);
  expect(invoke).toHaveBeenCalledTimes(2);
  expect(drawn, 'an answer with nothing new does not redraw').toHaveBeenCalledTimes(before);

  invoke.mockResolvedValue({ data: null, error: new Error('offline') });
  await tick(20_000);
  expect(screen.getByText('g1')).toBeTruthy();

  invoke.mockResolvedValue(answer([]));
  await act(async () => void window.dispatchEvent(new Event('focus')));
  expect(screen.getByText('g1'), 'asked a moment ago').toBeTruthy();
  await tick(6_000);
  await act(async () => void window.dispatchEvent(new Event('focus')));
  await tick(0);
  expect(screen.getByText('nothing')).toBeTruthy();
});

it('asks nothing while the tab is hidden, and asks at once when it comes back', async () => {
  const seen = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible');
  invoke.mockResolvedValue(answer(['g1']));
  render(
    <SyncProvider>
      <Names />
    </SyncProvider>,
  );
  await tick(0);
  expect(invoke).toHaveBeenCalledTimes(1);

  seen.mockReturnValue('hidden');
  await tick(10 * 60_000);
  expect(invoke).toHaveBeenCalledTimes(1);

  seen.mockReturnValue('visible');
  await act(async () => void document.dispatchEvent(new Event('visibilitychange')));
  await tick(0);
  expect(invoke).toHaveBeenCalledTimes(2);
  seen.mockRestore();
});
