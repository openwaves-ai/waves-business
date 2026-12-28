/**
 * Local alarms for shared bills the viewer pays (3 days before, and on the day,
 * 10:00). Same shape as `followUpReminders`: no server, no permission prompt,
 * never throws; a missing permission just means no reminder.
 */
import * as Notifications from 'expo-notifications';

import { pushSupported } from '@/lib/push';

const KEY = 'waves.householdbill';

let chain: Promise<void> = Promise.resolve();

/** Sign-out: drop every bill alarm of ours (they name the household's bills). */
export function cancelBillReminders(): Promise<void> {
  chain = chain.then(async () => {
    if (!pushSupported) return;
    try {
      for (const r of await Notifications.getAllScheduledNotificationsAsync())
        if ((r.content.data as { key?: string } | undefined)?.key === KEY)
          await Notifications.cancelScheduledNotificationAsync(r.identifier);
    } catch {
      // The next sign-in's sync reconciles.
    }
  });
  return chain;
}
