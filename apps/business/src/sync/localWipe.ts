/**
 * The sign-out wipe, on its own so it can be tested without React.
 *
 * The provider is the only caller, and the rule it keeps (every step attempted,
 * first failure rethrown) is the kind that breaks silently, so it earns a test
 * of its own.
 */

import { clearHomeSnapshot } from '@/lib/homeSnapshotStore';
import { clearImageCache } from '@/lib/storage/imageCache';

import { syncEngine } from './engine';

/**
 * Everything of the departing account's that lives on this device.
 *
 * `ownerId` is who is leaving, captured before the session went null: the home
 * snapshot is keyed by account, and a third account's snapshot on a shared phone
 * is not this sign-out's to delete.
 *
 * Every step is attempted even after one fails, and the first failure is
 * rethrown. A wipe that stopped halfway is a privacy problem, not a cosmetic
 * one.
 */
export async function clearLocalPrivateData(ownerId: string): Promise<void> {
  const failures: unknown[] = [];
  await syncEngine.clear().catch((error: unknown) => failures.push(error));
  await clearHomeSnapshot(ownerId).catch((error: unknown) => failures.push(error));
  try {
    clearImageCache();
  } catch (error) {
    failures.push(error);
  }
  if (failures.length > 0) throw failures[0];
}
