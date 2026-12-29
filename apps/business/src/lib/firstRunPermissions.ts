/**
 * First launch after install (or after the OTA that added this): ask for notifications, with the
 * plain system prompt. The microphone, camera and the rest are asked for where they are used, when
 * the person can see why.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

import { enablePush, pushConfigured, pushPermissionDetail, PushPermission } from '@/lib/push';

const KEY = 'firstRunPermissions:done';

/** Pure: ask only while undecided (not granted, and the system will still show its dialog). */
export function shouldAskNotifications(detail: {
  permission: PushPermission;
  canAskAgain: boolean;
}): boolean {
  return detail.permission !== PushPermission.Granted && detail.canAskAgain;
}

/** Never throws; every failure just leaves the flag done so nobody is asked twice. */
export async function askFirstRunPermissions(): Promise<void> {
  if (Platform.OS !== 'ios' && Platform.OS !== 'android') return;
  // Left undone, so a later build that can receive pushes still asks.
  if (!pushConfigured()) return;
  try {
    if (await AsyncStorage.getItem(KEY)) return;
    await AsyncStorage.setItem(KEY, '1');
    // enablePush(true) = system prompt, no explainer, and registers the token on a grant.
    if (shouldAskNotifications(await pushPermissionDetail())) await enablePush(true);
  } catch {
    // The flag is already set.
  }
}
