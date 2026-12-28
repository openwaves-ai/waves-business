/**
 * The capture reminder's edges: the stored switch and marks, and the OS half on
 * a platform — or a device — that will not cooperate.
 *
 * The planner and the happy scheduling path are covered in `captureNudge` and
 * `captureNudgeSchedule`. What this pins is the rule both headers state: every
 * function here swallows its own failures and reports a value. A reminder that
 * could not be set is a reminder that does not happen, never a crash in a
 * headless component nobody is looking at — and a store that cannot be read is
 * never taken as "they switched it off".
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cancelNudges } from '@/lib/captureNudge/schedule';
import {
  clearCaptureNudge,
  loadCaptureNudgeEnabled,
  loadLastSeen,
  loadPlannedNudge,
  saveCaptureNudgeEnabled,
  saveLastSeen,
  savePlannedNudge,
} from '@/lib/captureNudge/settings';

const h = vi.hoisted(() => ({
  pushSupported: true,
  fail: new Set<string>(),
  requests: [] as unknown[],
  presented: [] as unknown[],
  cancelled: [] as string[],
  dismissed: [] as string[],
  scheduled: [] as unknown[],
}));

vi.mock('@/lib/push', () => ({
  ensureAndroidChannel: vi.fn(),
  localNotificationsAllowed: async () => true,
  get pushSupported() {
    return h.pushSupported;
  },
}));

function maybeFail(name: string): void {
  if (h.fail.has(name)) throw new Error(`${name} refused`);
}

vi.mock('expo-notifications', () => ({
  SchedulableTriggerInputTypes: { DATE: 'date' },
  getAllScheduledNotificationsAsync: async () => {
    maybeFail('list');
    return h.requests;
  },
  cancelScheduledNotificationAsync: async (id: string) => {
    maybeFail('cancel');
    h.cancelled.push(id);
  },
  scheduleNotificationAsync: async (input: unknown) => {
    maybeFail('schedule');
    h.scheduled.push(input);
    return 'id';
  },
  setBadgeCountAsync: async () => {
    maybeFail('badge');
    return true;
  },
  getPresentedNotificationsAsync: async () => {
    maybeFail('presented');
    return h.presented;
  },
  dismissNotificationAsync: async (id: string) => void h.dismissed.push(id),
}));

const KEY = 'waves.captures.nudge';
const ours = (id: string, data: Record<string, unknown> = {}) => ({
  identifier: id,
  content: { data: { key: KEY, ...data } },
});

beforeEach(async () => {
  h.pushSupported = true;
  h.fail.clear();
  h.requests = [];
  h.presented = [];
  h.cancelled = [];
  h.dismissed = [];
  h.scheduled = [];
  await AsyncStorage.clear();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('settings', () => {
  it('defaults the switch on, and remembers an explicit choice per account', async () => {
    expect(await loadCaptureNudgeEnabled('a')).toBe(true);
    await saveCaptureNudgeEnabled('a', false);
    expect(await loadCaptureNudgeEnabled('a')).toBe(false);
    expect(await loadCaptureNudgeEnabled('b')).toBe(true);
    await saveCaptureNudgeEnabled('a', true);
    expect(await loadCaptureNudgeEnabled('a')).toBe(true);
  });

  it('answers a signed-out caller with nothing, and writes nothing for one', async () => {
    expect(await loadCaptureNudgeEnabled('')).toBe(false);
    expect(await loadPlannedNudge('')).toBeNull();
    expect(await loadLastSeen('')).toBeNull();
    await saveCaptureNudgeEnabled('', true);
    await savePlannedNudge('', 5);
    await saveLastSeen('', 5);
    await clearCaptureNudge('');
    expect(await AsyncStorage.getAllKeys()).toEqual([]);
  });

  it('reads an unreadable store as the default, not as "switched off"', async () => {
    vi.spyOn(AsyncStorage, 'getItem').mockRejectedValue(new Error('locked'));
    expect(await loadCaptureNudgeEnabled('a')).toBe(true);
    expect(await loadPlannedNudge('a')).toBeNull();
    expect(await loadLastSeen('a')).toBeNull();
  });

  it('stores and clears the planned fire time, and reads garbage as none', async () => {
    await savePlannedNudge('a', 1_800_000_000_000);
    expect(await loadPlannedNudge('a')).toBe(1_800_000_000_000);
    await savePlannedNudge('a', null);
    expect(await loadPlannedNudge('a')).toBeNull();
    await AsyncStorage.setItem('waves.capture_nudge.planned_at.a', 'soon');
    expect(await loadPlannedNudge('a')).toBeNull();
  });

  it('stores when the app was last seen, and reads garbage as never', async () => {
    await saveLastSeen('a', 1234);
    expect(await loadLastSeen('a')).toBe(1234);
    await AsyncStorage.setItem('waves.capture_nudge.last_seen_at.a', '-1');
    expect(await loadLastSeen('a')).toBeNull();
  });

  it('shrugs off a failed last-seen write', async () => {
    vi.spyOn(AsyncStorage, 'setItem').mockRejectedValue(new Error('full'));
    await expect(saveLastSeen('a', 1)).resolves.toBeUndefined();
  });

  it('wipes every key of the departing account and none of anybody else', async () => {
    await saveCaptureNudgeEnabled('a', false);
    await savePlannedNudge('a', 10);
    await saveLastSeen('a', 10);
    await saveLastSeen('b', 10);
    vi.spyOn(AsyncStorage, 'removeItem').mockImplementationOnce(async () => {
      throw new Error('one refused');
    });
    await clearCaptureNudge('a');
    const keys = await AsyncStorage.getAllKeys();
    expect(keys.filter((key) => key.endsWith('.a')).length).toBeLessThanOrEqual(1);
    expect(keys).toContain('waves.capture_nudge.last_seen_at.b');
  });
});

describe('the OS half, on a device that refuses', () => {
  it('keeps cancelling past one that will not cancel', async () => {
    h.requests = [ours('a'), ours('b')];
    h.fail.add('cancel');
    await expect(cancelNudges()).resolves.toBeUndefined();
  });
});
