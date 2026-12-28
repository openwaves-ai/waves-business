/**
 * The first-run flow (`app/start.tsx`): who sees it, and where it sends them.
 *
 * It is for brand-new accounts only. "New" is read from facts the phone
 * already has: no groups, and neither this flag nor the old three intro cards
 * answered for the account. Anyone else is marked seen so a later empty
 * account list (a deleted group) never brings it back.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';



export type FirstRunDecision = 'wait' | 'show' | 'skip' | 'mark-existing';

/** After this long, let the app render while the first sync continues. */
export const FIRST_RUN_WAIT_TIMEOUT_MS = 3_000;

/** A timed-out wait affects presentation only; the underlying decision can still become `show`. */
export function firstRunDisplayDecision(
  decision: FirstRunDecision,
  timedOut: boolean,
): FirstRunDecision {
  return decision === 'wait' && timedOut ? 'skip' : decision;
}

export function decideFirstRun(input: {
  /** This flow's own flag; null until storage has answered. */
  seen: boolean | null;
  /** The old intro cards' flag; null until storage has answered. */
  introSeen: boolean | null;
  groupsReady: boolean;
  groupCount: number;
}): FirstRunDecision {
  if (input.seen === true) return 'skip';
  if (input.seen === null || input.introSeen === null) return 'wait';
  // Already answered the old cards: not new, and no need to hold the app for a first sync (offline launch).
  if (input.introSeen) return 'mark-existing';
  if (!input.groupsReady) return 'wait';
  return input.groupCount > 0 || input.introSeen ? 'mark-existing' : 'show';
}

/** The join screen: the first run must not pull someone off them. */
export const isInviteRoute = (path: string): boolean =>
  path === '/join' || path.startsWith('/join?');

/**
 * The intro cards no longer cover the app on their own: everyone meets the
 * first-run flow (`/start`) instead, and "What Waves does" in Settings opens the
 * same cards on request. Kept as a function so the root layout's gate needs no edit.
 */
export const shouldShowIntro = (_input: {
  signedIn: boolean;
  introSeen: boolean | null;
  flow: FirstRunDecision;
  path: string;
}): boolean => false;

/** The sign-in's placeholder name is not a name anyone chose. */
export const nameForField = (displayName: string | null | undefined): string => {
  const name = (displayName ?? '').trim();
  return name === 'Guest' ? '' : name;
};

/**
 * A readable name from an email, for a joiner who never gave one: "raju.k+qa@x.com" -> "Raju K".
 * Empty when the address gives nothing to work with (a phone account has no email).
 */
export const nameFromEmail = (email: string | null | undefined): string =>
  (email ?? '')
    .split('@')[0]!
    .split('+')[0]!
    .split(/[._-]+/)
    .filter((w) => /\p{L}/u.test(w))
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ')
    .slice(0, 60);

const slot = (ownerId: string): string => `waves.first_run_flow_seen.${ownerId}`;
const answers = new Map<string, boolean>();
const listeners = new Set<() => void>();
const notify = (): void => listeners.forEach((listener) => listener());

/** Never rejects. Unreadable storage reports "seen": a phone that cannot answer must not trap anyone. */
export async function firstRunSeen(ownerId: string): Promise<boolean> {
  let seen = true;
  try {
    seen = (await AsyncStorage.getItem(slot(ownerId))) === 'yes';
  } catch {
    // keep the safe answer
  }
  answers.set(ownerId, seen);
  notify();
  return seen;
}

export async function rememberFirstRunSeen(ownerId: string): Promise<void> {
  answers.set(ownerId, true);
  notify();
  try {
    await AsyncStorage.setItem(slot(ownerId), 'yes');
  } catch {
    // costs one repeat, not a stuck screen
  }
}

/** The answer for this account: null until `firstRunSeen` has run. */
export function useFirstRunSeen(ownerId: string | null): boolean | null {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => (ownerId ? (answers.get(ownerId) ?? null) : null),
  );
}
