/**
 * Encrypted storage for the Home snapshot. Sealed with the sync mirror's key
 * (the keystore-held DEK), bound to the per-account storage key, so it is as
 * protected as the mirror and unreadable once sign-out destroys that key.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';


import {
legacySnapshotKey,snapshotKey,
type HomeSnapshot
} from './homeSnapshot';

const memory = new Map<string, HomeSnapshot | null>();
// Per owner: loads, saves and the wipe run one at a time, and the wipe bumps the
// generation so anything started before it can no longer write back afterwards.
const generation = new Map<string, number>();
const chain = new Map<string, Promise<unknown>>();
const gen = (owner: string): number => generation.get(owner) ?? 0;

function serialised<T>(owner: string, task: () => Promise<T>): Promise<T> {
  const run = (chain.get(owner) ?? Promise.resolve()).then(task, task);
  chain.set(
    owner,
    run.catch(() => {}),
  );
  return run;
}

export async function clearHomeSnapshot(ownerId: string): Promise<void> {
  generation.set(ownerId, gen(ownerId) + 1);
  memory.delete(ownerId);
  await serialised(ownerId, async () => {
    await AsyncStorage.removeItem(legacySnapshotKey(ownerId));
    await AsyncStorage.removeItem(snapshotKey(ownerId));
  });
}
