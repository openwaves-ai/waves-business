/**
 * What this phone remembers about its plan notifications: the three switches,
 * and a small history of what it scheduled and what got tapped (nothing in
 * `expo-notifications` reports a delivery, so "went off" is inferred from a fire
 * time in the past). Device-local and owner-scoped, like `captureNudge/settings`.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';

const PREF_KEY = 'waves.plan_nudge.pref';
const SCHEDULED_KEY = 'waves.plan_nudge.scheduled';
const OPENED_KEY = 'waves.plan_nudge.opened';
const FORECAST_MISSING_KEY = 'waves.plan_nudge.forecast_missing';

const scoped = (base: string, ownerId: string): string => `${base}.${ownerId}`;

/** On the way out of an account. Best effort. */
export async function clearPlanNudge(ownerId: string): Promise<void> {
  if (!ownerId) return;
  const keys = [
    ...(['bills', 'recap', 'daily'] as const).map((n) => `${PREF_KEY}.${n}`),
    SCHEDULED_KEY,
    OPENED_KEY,
    FORECAST_MISSING_KEY,
  ];
  await Promise.all(keys.map((k) => AsyncStorage.removeItem(scoped(k, ownerId)).catch(() => {})));
}
