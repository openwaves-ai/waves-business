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

describe('the OS half, on a device that refuses', () => {
  it('keeps cancelling past one that will not cancel', async () => {
    h.requests = [ours('a'), ours('b')];
    h.fail.add('cancel');
    await expect(cancelNudges()).resolves.toBeUndefined();
  });
});
