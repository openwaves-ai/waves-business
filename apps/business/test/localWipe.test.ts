/**
 * The sign-out wipe does every step, even after one of them fails.
 *
 * `clearLocalPrivateData` erases the sync mirror and queue, the home snapshot and
 * the image cache. A wipe that stops at the first error leaves the rest of the
 * departing person's data on a phone somebody else is about to use, so each step
 * is attempted regardless, and only then is the first failure rethrown.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
  engineClear: vi.fn(),
  clearHomeSnapshot: vi.fn(),
  clearImageCache: vi.fn(),
}));

vi.mock('../src/sync/engine', () => ({ syncEngine: { clear: h.engineClear } }));
vi.mock('@/lib/homeSnapshotStore', () => ({ clearHomeSnapshot: h.clearHomeSnapshot }));
vi.mock('@/lib/storage/imageCache', () => ({ clearImageCache: h.clearImageCache }));

const { clearLocalPrivateData } = await import('../src/sync/localWipe');

beforeEach(() => {
  h.engineClear.mockReset().mockResolvedValue(undefined);
  h.clearHomeSnapshot.mockReset().mockResolvedValue(undefined);
  h.clearImageCache.mockReset();
});

describe('clearLocalPrivateData', () => {
  it('runs every step for the departing owner', async () => {
    await clearLocalPrivateData('owner-1');
    expect(h.engineClear).toHaveBeenCalledTimes(1);
    expect(h.clearHomeSnapshot).toHaveBeenCalledWith('owner-1');
    expect(h.clearImageCache).toHaveBeenCalledTimes(1);
  });

  it('runs the rest and rethrows the first failure when several steps fail', async () => {
    const first = new Error('first');
    h.engineClear.mockRejectedValue(first);
    h.clearHomeSnapshot.mockRejectedValue(new Error('second'));
    h.clearImageCache.mockImplementation(() => {
      throw new Error('third');
    });
    await expect(clearLocalPrivateData('owner-2')).rejects.toBe(first);
    expect(h.clearHomeSnapshot).toHaveBeenCalledWith('owner-2');
    expect(h.clearImageCache).toHaveBeenCalledTimes(1);
  });

  it('reports a synchronous throw from the image cache', async () => {
    const busy = new Error('cache dir busy');
    h.clearImageCache.mockImplementation(() => {
      throw busy;
    });
    await expect(clearLocalPrivateData('owner-3')).rejects.toBe(busy);
  });
});
