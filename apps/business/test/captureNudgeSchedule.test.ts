import { cancelNudges } from '@/lib/captureNudge/schedule';

import { beforeEach, describe, expect, it, vi } from 'vitest';

const notifications = vi.hoisted(() => ({
  requests: [] as { identifier: string; content: { data?: Record<string, unknown> } }[],
  cancelled: [] as string[],
  badgeCounts: [] as number[],
  scheduled: [] as unknown[],
  /** What is already in the notification shade, delivered. */
  presented: [] as {
    request: { identifier: string; content: { data?: Record<string, unknown> } };
  }[],
  dismissed: [] as string[],
}));

/** Whether the OS currently allows local notifications, per test. */
let permitted = true;

vi.mock('@/lib/push', () => ({
  ensureAndroidChannel: vi.fn(),
  localNotificationsAllowed: async () => permitted,
  pushSupported: true,
}));

vi.mock('expo-notifications', () => ({
  SchedulableTriggerInputTypes: { DATE: 'date' },
  getAllScheduledNotificationsAsync: async () => notifications.requests,
  cancelScheduledNotificationAsync: async (identifier: string) => {
    notifications.cancelled.push(identifier);
  },
  scheduleNotificationAsync: async (input: unknown) => {
    notifications.scheduled.push(input);
    return 'scheduled-id';
  },
  setBadgeCountAsync: async (count: number) => {
    notifications.badgeCounts.push(count);
    return true;
  },
  getPresentedNotificationsAsync: async () => notifications.presented,
  dismissNotificationAsync: async (identifier: string) => {
    notifications.dismissed.push(identifier);
  },
}));

const OUR_NUDGE = { identifier: 'ours', content: { data: { key: 'waves.captures.nudge' } } };
const OTHER_NUDGE = { identifier: 'theirs', content: { data: { key: 'waves.other' } } };

describe('capture nudge scheduler', () => {
  beforeEach(() => {
    notifications.requests = [];
    notifications.cancelled = [];
    notifications.badgeCounts = [];
    notifications.scheduled = [];
    notifications.presented = [];
    notifications.dismissed = [];
    permitted = true;
  });

  it('clears the app badge when cancelling the waiting-captures reminder', async () => {
    notifications.requests = [OUR_NUDGE, OTHER_NUDGE];

    await cancelNudges();

    expect(notifications.cancelled).toEqual(['ours']);
    expect(notifications.badgeCounts).toEqual([0]);
  });
});
