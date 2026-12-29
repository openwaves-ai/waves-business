/**
 * What to do once the next sign-in lands.
 *
 * Somebody on a join link who signs up or logs in first is brought back to that
 * link afterwards, so the invite's token waits in `localStorage` meanwhile. It
 * is the key to a business, so it never leaves the browser and is removed as
 * soon as it is read. Every read tolerates a missing, blocked or corrupt store:
 * the worst case is somebody re-opening the invite link themselves.
 */

const AFTER_SIGN_IN = 'waves.afterSignIn';
/** Written by older versions, which let a guest join: the invites that guest opened. */
const OLD_GUEST_JOINS = 'waves.guestJoins';

/** The slice of `Storage` this needs, so tests can hand in a map. */
export type KeyValue = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/** Go back to a join link that was waiting for somebody to sign in first. */
export type AfterSignIn = { kind: 'join'; token: string };

function browserStore(): KeyValue | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
}

function readJson(store: KeyValue | null, key: string): unknown {
  if (!store) return null;
  try {
    const raw = store.getItem(key);
    return raw ? (JSON.parse(raw) as unknown) : null;
  } catch {
    return null;
  }
}

function write(store: KeyValue | null, key: string, value: unknown): void {
  if (!store) return;
  try {
    if (value === null) store.removeItem(key);
    else store.setItem(key, JSON.stringify(value));
  } catch {
    // Storage full or blocked: the sign-in still works, it just cannot come back here.
  }
}

/** Forget the invites an old guest session opened; nothing reads them any more. */
export function forgetGuestJoins(store: KeyValue | null = browserStore()): void {
  write(store, OLD_GUEST_JOINS, null);
}

/**
 * How long a queued link waits for its sign-in. Anything older is a sign-in
 * somebody abandoned, and must not be applied to whoever signs in on this
 * browser next.
 */
export const QUEUE_TTL_MS = 30 * 60 * 1000;

/** Somebody on a join link chose to sign in first: bring them back to it. */
export function queueJoinAfterSignIn(
  token: string,
  store: KeyValue | null = browserStore(),
  now: number = Date.now(),
): void {
  write(store, AFTER_SIGN_IN, { kind: 'join', token, at: now });
}

/** Drop whatever is queued: the sign-in it was for did not happen. */
export function clearAfterSignIn(store: KeyValue | null = browserStore()): void {
  write(store, AFTER_SIGN_IN, null);
}

/** What was queued for this sign-in, removed as it is read. Stale queues are dropped. */
export function takeAfterSignIn(
  store: KeyValue | null = browserStore(),
  now: number = Date.now(),
): AfterSignIn | null {
  const value = readJson(store, AFTER_SIGN_IN) as {
    kind?: unknown;
    token?: unknown;
    at?: unknown;
  } | null;
  write(store, AFTER_SIGN_IN, null);
  if (typeof value?.at !== 'number' || now - value.at > QUEUE_TTL_MS || value.at > now) {
    return null;
  }
  if (value.kind === 'join' && typeof value.token === 'string' && value.token !== '') {
    return { kind: 'join', token: value.token };
  }
  return null;
}

const PROVIDER = 'waves.oauthProvider';

/** Which provider the redirect about to happen is for, so the answer can name it. */
export function rememberProvider(
  provider: 'google' | 'apple',
  store: KeyValue | null = browserStore(),
): void {
  write(store, PROVIDER, provider);
}

/** The provider of the last redirect sign-in; Google when unknown. */
export function lastProvider(store: KeyValue | null = browserStore()): 'google' | 'apple' {
  return readJson(store, PROVIDER) === 'apple' ? 'apple' : 'google';
}
