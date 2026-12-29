/**
 * Somebody who signs in first is brought back to the invite they had open.
 */
import { describe, expect, it } from 'vitest';

import {
  clearAfterSignIn,
  forgetGuestJoins,
  QUEUE_TTL_MS,
  lastProvider,
  queueJoinAfterSignIn,
  rememberProvider,
  takeAfterSignIn,
  type KeyValue,
} from '../src/lib/afterSignIn';

function memoryStore(): KeyValue & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  };
}

describe('invites an old guest session opened', () => {
  it('are forgotten, and nothing else is', () => {
    const store = memoryStore();
    store.data.set('waves.guestJoins', JSON.stringify({ guestId: 'g', tokens: ['tok-a'] }));
    queueJoinAfterSignIn('tok-z', store);
    forgetGuestJoins(store);
    expect(store.data.has('waves.guestJoins')).toBe(false);
    expect(takeAfterSignIn(store)).toEqual({ kind: 'join', token: 'tok-z' });
    expect(() => forgetGuestJoins(null)).not.toThrow();
  });
});

describe('the invite that waits for a sign-in', () => {
  it('brings somebody who signed in first back to the join link', () => {
    const store = memoryStore();
    queueJoinAfterSignIn('tok-z', store);
    expect(takeAfterSignIn(store)).toEqual({ kind: 'join', token: 'tok-z' });
    // Read once: a later sign-in is not taken there again.
    expect(takeAfterSignIn(store)).toBeNull();
  });

  it('drops a sign-in somebody abandoned, so the next person is not joined', () => {
    const store = memoryStore();
    queueJoinAfterSignIn('tok-a', store, 1_000);
    expect(takeAfterSignIn(store, 1_000 + QUEUE_TTL_MS + 1)).toBeNull();
    // Gone, not merely skipped.
    expect(store.data.has('waves.afterSignIn')).toBe(false);
  });

  it('can be taken back when the sign-in does not go ahead', () => {
    const store = memoryStore();
    queueJoinAfterSignIn('tok-z', store);
    clearAfterSignIn(store);
    expect(takeAfterSignIn(store)).toBeNull();
  });

  it('ignores a queue it does not recognise', () => {
    const store = memoryStore();
    const at = Date.now();
    store.data.set('waves.afterSignIn', JSON.stringify({ kind: 'rejoin', tokens: ['tok'], at }));
    expect(takeAfterSignIn(store)).toBeNull();
    store.data.set('waves.afterSignIn', JSON.stringify({ kind: 'join', token: '', at }));
    expect(takeAfterSignIn(store)).toBeNull();
    // No timestamp: an old-format or hand-made entry is not trusted.
    store.data.set('waves.afterSignIn', JSON.stringify({ kind: 'join', token: 'tok' }));
    expect(takeAfterSignIn(store)).toBeNull();
  });
});

describe('which provider the answer names', () => {
  it('remembers Apple, and falls back to Google', () => {
    const store = memoryStore();
    expect(lastProvider(store)).toBe('google');
    rememberProvider('apple', store);
    expect(lastProvider(store)).toBe('apple');
    rememberProvider('google', store);
    expect(lastProvider(store)).toBe('google');
  });
});
