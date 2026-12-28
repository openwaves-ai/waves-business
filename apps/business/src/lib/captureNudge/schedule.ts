/**
 * The half that talks to the operating system: read what alarm we hold, drop
 * it, set a new one.
 *
 * ## Local, not a push
 *
 * `scheduleNotificationAsync` with a DATE trigger — the phone setting an alarm
 * on itself. Nothing here goes near `waves_notify`, `notify-fanout` or pg_cron,
 * and the reasons are argued in full in `docs/plan-recurring-money-events.md`
 * §5.1. The short version, for the capture inbox specifically:
 *
 * - The server would have to be told what somebody is holding unfiled and how
 *   long they have held it, in order to decide whether to say anything. Nothing
 *   needs to know that but the phone, which already does.
 * - `notifications.title` and `.body` are plaintext columns read by the fanout,
 *   by the email claim and by the operator console. A reminder about a person's
 *   own unfiled receipts does not belong in a shared table.
 * - There is no per-user time zone anywhere in this schema — only
 *   `groups.time_zone` — so a server job has no hour to fire at. The device has
 *   the only clock that knows what "this evening" means here.
 * - It needs nothing: no FCM/APNs credentials, no EAS project id, no
 *   `push_tokens` row, no Vault secret, no cron. Five things that must all hold
 *   for a server push to land, against one (permission) for this.
 *
 * ## Nothing here throws, and nothing here is required
 *
 * `expo-notifications` is a native module. It is imported the same way
 * `lib/push.ts` imports it — statically, because it is already in every binary
 * this code can reach, and guarded by `pushSupported` before any call, because
 * reaching into it on web throws rather than no-opping and would take the whole
 * app down on the platform this repo uses for visual checks. Every exported
 * function below swallows its own failures and reports a value: a reminder that
 * could not be set is a reminder that does not happen, never a crash in a
 * headless component nobody is looking at.
 *
 * ## Why the OS list is the source of truth
 *
 * What we hold is read back from `getAllScheduledNotificationsAsync` rather
 * than from our own storage, and matched on a `key` inside the payload. A
 * reinstall, a "clear all", another build's leftovers — the list is the only
 * thing that actually knows. Our stored copy records when the last one was
 * *due*, which the list cannot tell us because a fired notification simply
 * disappears from it.
 */

import * as Notifications from 'expo-notifications';

import { pushSupported } from '@/lib/push';

/**
 * Stamped into every reminder this feature schedules, so the sweep below can
 * tell ours from anything else the app might one day schedule — and so a
 * cancel-all never reaches somebody else's notification.
 */
const NUDGE_KEY = 'waves.captures.nudge';

/** Every reminder of ours the OS is currently holding, newest schedule last. */
async function ourRequests(): Promise<Notifications.NotificationRequest[]> {
  if (!pushSupported) return [];
  try {
    const all = await Notifications.getAllScheduledNotificationsAsync();
    return all.filter((request) => {
      const data = request.content.data as { key?: unknown } | undefined;
      return data?.key === NUDGE_KEY;
    });
  } catch {
    // An unreadable list is treated as an empty one. The worst case is that we
    // schedule a duplicate, which the cancel in `scheduleNudge` then clears.
    return [];
  }
}

/**
 * Clear the app badge written by this reminder.
 *
 * Scheduled requests can be cancelled, but a reminder that already fired is no
 * longer in the scheduled list. Its badge is still on the app until somebody
 * explicitly takes it down, so cancellation and zero-waiting passes both do.
 */
export async function clearNudgeBadge(): Promise<void> {
  await setNudgeBadge(0);
}

/**
 * Put the true number of waiting drafts on the app icon.
 *
 * The reminder carries a `badge` in its payload, which is the count as it was
 * *when the reminder was scheduled* and the only number the icon ever had. That
 * is wrong twice over. It goes stale the moment anything is filed, and on the
 * launchers that ignore a notification's own number — a great many Android
 * ones — the icon instead shows how many of our notifications are sitting in
 * the shade. Two reminders left unread read as "2" on an inbox holding a
 * hundred and twenty-nine drafts, which is not a small number rendered badly;
 * it is a different fact.
 *
 * So the count is written directly, from the foreground, every time a pass runs
 * with a fresh figure. Where the launcher honours it the icon agrees with the
 * app; where it does not, nothing is worse than before.
 */
export async function setNudgeBadge(count: number): Promise<void> {
  if (!pushSupported) return;
  try {
    await Notifications.setBadgeCountAsync(Math.max(0, count));
  } catch {
    // Badges are advisory. A device that refuses must not make the foreground
    // sync fail; the next successful pass will try again.
  }
}

/** Drop every reminder of ours. Used by the planner, and by sign-out. */
export async function cancelNudges(): Promise<void> {
  for (const request of await ourRequests()) {
    try {
      await Notifications.cancelScheduledNotificationAsync(request.identifier);
    } catch {
      // One that will not cancel is one that may still fire. Nothing useful to
      // do about it, and stopping here would leave the others standing too.
    }
  }
  await clearNudgeBadge();
}
