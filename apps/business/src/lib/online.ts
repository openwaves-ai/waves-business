import * as Network from 'expo-network';

import { loadSyncNetworkPreference, networkAllows } from '@/lib/syncNetwork';

/** Whether the phone has a connection right now. Offline only when the platform says so. */
export async function checkOnline(): Promise<boolean> {
  try {
    const state = await Network.getNetworkStateAsync();
    return state.isConnected !== false && state.isInternetReachable !== false;
  } catch {
    return true;
  }
}

/** Does the sync network preference allow this connection type? Fails open. */
export async function networkPermits(): Promise<boolean> {
  try {
    const { type } = await Network.getNetworkStateAsync();
    return networkAllows(await loadSyncNetworkPreference(), type);
  } catch {
    return true;
  }
}
