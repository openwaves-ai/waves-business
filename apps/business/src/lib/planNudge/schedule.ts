/**
 * The half that talks to the OS: local date-trigger alarms (inexact, so no
 * Android 14 exact-alarm permission), read back from the OS list, which is the
 * source of truth. Nothing here throws. See `captureNudge/schedule.ts`.
 */

import * as Notifications from 'expo-notifications';

import { pushSupported } from '@/lib/push';

/** Stamped into every notification of ours, so a sweep never touches anybody else's. */
export const PLAN_KEY = 'waves.plan.nudge';

async function ourRequests(): Promise<Notifications.NotificationRequest[]> {
  if (!pushSupported) return [];
  try {
    const all = await Notifications.getAllScheduledNotificationsAsync();
    return all.filter((r) => (r.content.data as { key?: unknown } | undefined)?.key === PLAN_KEY);
  } catch {
    return [];
  }
}

export async function cancelPlanNudges(): Promise<void> {
  for (const request of await ourRequests()) {
    try {
      await Notifications.cancelScheduledNotificationAsync(request.identifier);
    } catch {
      // One that will not cancel may still fire; stopping would strand the rest.
    }
  }
}
