/**
 * Whether this person agreed to usage counts (`lib/events`).
 *
 * Nothing is counted until they say yes, and a no takes effect at once: `events`
 * asks `usageAllowed()` in the same tick it would send. The answer belongs to an
 * account, not to the phone, so two people who share a phone each decide for
 * themselves, and nobody is counted while signed out.
 *
 * Every doubt means no: signed out, still reading, never asked, unreadable.
 */

import { useSyncExternalStore } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

export type UsageChoice = 'loading' | 'unasked' | 'on' | 'off';

const slot = (ownerId: string): string => `waves.usage_counts.${ownerId}`;

let owner: string | null = null;
let choice: UsageChoice = 'loading';
let reading: Promise<void> = Promise.resolve();
const listeners = new Set<() => void>();

function set(next: UsageChoice): void {
  if (choice === next) return;
  choice = next;
  for (const listener of [...listeners]) listener();
}

/** Says whose answer counts from now on. Resolves once it is known; never rejects. */
export function setUsageOwner(ownerId: string | null): Promise<void> {
  if (ownerId === owner) return reading;
  owner = ownerId;
  set('loading');
  reading = !ownerId
    ? Promise.resolve()
    : AsyncStorage.getItem(slot(ownerId)).then(
        (stored) => {
          // A choice made while this was being read is newer than what was stored.
          if (owner !== ownerId || choice !== 'loading') return;
          set(stored === 'on' || stored === 'off' ? stored : 'unasked');
        },
        () => {
          if (owner === ownerId && choice === 'loading') set('off');
        },
      );
  return reading;
}

/** May something be counted right now? Synchronous, so it can sit directly before a send. */
export function usageAllowed(): boolean {
  return choice === 'on';
}

export function usageChoice(): UsageChoice {
  return choice;
}

/**
 * Records an answer. It holds from this moment, before it is stored. Resolves to
 * false when it could not be stored: it then holds only until the app closes.
 */
export async function setUsageChoice(ownerId: string, on: boolean): Promise<boolean> {
  // The account may have changed while the question was on screen.
  if (ownerId === owner) set(on ? 'on' : 'off');
  try {
    await AsyncStorage.setItem(slot(ownerId), on ? 'on' : 'off');
    return true;
  } catch {
    return false;
  }
}

/** For a deleted account. Never rejects. */
export async function forgetUsageChoice(ownerId: string): Promise<void> {
  if (ownerId === owner) set('off');
  await AsyncStorage.removeItem(slot(ownerId)).catch(() => {});
}

export function useUsageChoice(): UsageChoice {
  return useSyncExternalStore((listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }, usageChoice);
}
