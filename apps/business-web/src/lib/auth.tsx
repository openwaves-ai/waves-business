'use client';

/**
 * Who is looking at the page.
 *
 * One source of truth for the session, shared by the shell, the sign-in
 * screen and every data page. The session is read once and then kept live by
 * `onAuthChange`, so signing in on the callback route or out from the avatar
 * menu re-renders the whole app without a reload.
 *
 * Waves Business has no guests: a session here is always a real account. An
 * anonymous one left by an older version is signed out and never shown.
 */

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { Session } from '@supabase/supabase-js';
import * as Sentry from '@sentry/nextjs';

import { waves } from '@/lib/waves';
import { forgetGuestJoins, rememberProvider } from '@/lib/afterSignIn';
import { markSignedIn } from '@/lib/signedInHint';
import { setViewerProfileId } from '@/lib/viewerLabel';

interface AuthValue {
  session: Session | null;
  profileId: string | null;
  loading: boolean;
  signInWithGoogle: () => Promise<void>;
  /** Exchange an identity token from Google's own sheet; never navigates. */
  signInWithGoogleCredential: (idToken: string, nonce: string) => Promise<void>;
  signInWithApple: () => Promise<void>;
  signInWithEmail: (email: string) => Promise<void>;
  /** The six digits from the sign-in mail. */
  verifyEmailCode: (email: string, code: string, kind?: 'email' | 'signup') => Promise<void>;
  withPassword: (
    email: string,
    password: string,
    intent: 'sign_in' | 'sign_up',
  ) => Promise<{ confirmEmail: boolean }>;
  signOut: () => Promise<void>;
}

/** The longest the page waits for an old guest session to be signed out before it opens the door. */
const END_GUEST_HOLD_MS = 10_000;

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [endingGuest, setEndingGuest] = useState(false);
  const endedGuests = useRef(new Set<string>());

  /**
   * The one way a session gets in. An anonymous one is never shown to a page: it
   * is signed out and the sign-in door follows. Once per guest per page load, so
   * a sign-out that fails cannot turn into a loop; the session stays hidden.
   */
  const takeSession = useCallback((next: Session | null) => {
    if (next?.user.is_anonymous !== true) {
      setSession(next);
      return;
    }
    const guestId = next.user.id;
    setSession(null);
    if (endedGuests.current.has(guestId)) return;
    endedGuests.current.add(guestId);
    // The door waits, so this sign-out cannot land on top of somebody signing in.
    setEndingGuest(true);
    forgetGuestJoins();
    void Promise.race([
      waves.signOut(),
      new Promise((resolve) => setTimeout(resolve, END_GUEST_HOLD_MS)),
    ])
      .catch((caught: unknown) =>
        Sentry.captureException(caught, { tags: { where: 'web.auth.endGuest' } }),
      )
      .finally(() => setEndingGuest(false));
  }, []);

  useEffect(() => {
    let active = true;
    // `onAuthChange` is authoritative once it has spoken. The initial read may
    // resolve after it and would otherwise reinstate a stale session.
    let fromSubscription = false;
    void waves.session().then((next) => {
      if (!active || fromSubscription) return;
      takeSession(next);
      setLoading(false);
    });
    const unsubscribe = waves.onAuthChange((next) => {
      fromSubscription = true;
      takeSession(next);
      setLoading(false);
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, [takeSession]);

  useEffect(() => {
    if (!loading) markSignedIn(session !== null);
  }, [loading, session]);

  const signInWithGoogle = useCallback(async () => {
    // Back to the callback route with the code in the URL; it finishes there.
    rememberProvider('google');
    await waves.signInWithGoogle(`${window.location.origin}/auth/callback`);
  }, []);

  const signInWithGoogleCredential = useCallback(async (idToken: string, nonce: string) => {
    // No `redirectTo`: the session lands in this tab, and `onAuthChange`
    // re-renders the app where it stands.
    await waves.signInWithGoogleCredential(idToken, nonce);
  }, []);

  const signInWithApple = useCallback(async () => {
    // Apple's own round trip is `form_post` to Supabase, not to us, so by the
    // time the browser is handed back it looks exactly like Google's: the same
    // callback route, the same one-time code. Nothing here is Apple-shaped.
    rememberProvider('apple');
    await waves.signInWithApple(`${window.location.origin}/auth/callback`);
  }, []);

  const signInWithEmail = useCallback(async (email: string) => {
    // The mail carries a code, not a link; the redirect is only a fallback.
    await waves.signInWithEmail(email, `${window.location.origin}/auth/callback`);
  }, []);

  const verifyEmailCode = useCallback(
    async (email: string, code: string, kind: 'email' | 'signup' = 'email') => {
      await waves.verifyEmailCode(email, code, kind);
    },
    [],
  );

  const withPassword = useCallback(
    async (email: string, password: string, intent: 'sign_in' | 'sign_up') => {
      // The one correct call (sign up or sign in) is chosen
      // by @waves/core inside the client — never guessed here.
      return waves.withPassword(email, password, intent);
    },
    [],
  );

  const signOut = useCallback(async () => {
    await waves.signOut();
  }, []);

  setViewerProfileId(session?.user.id ?? null);

  const value = useMemo<AuthValue>(
    () => ({
      session,
      profileId: session?.user.id ?? null,
      loading: loading || endingGuest,
      signInWithGoogle,
      signInWithGoogleCredential,
      signInWithApple,
      signInWithEmail,
      verifyEmailCode,
      withPassword,
      signOut,
    }),
    [
      session,
      loading,
      endingGuest,
      signInWithGoogle,
      signInWithGoogleCredential,
      signInWithApple,
      signInWithEmail,
      verifyEmailCode,
      withPassword,
      signOut,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside AuthProvider');
  return value;
}

/**
 * What to call the person and which photo to show — the name Google gave,
 * else the email. Derived here so the shell and every page agree
 * rather than each digging through `user_metadata` its own way.
 */
export function useAccount(): { userName: string; avatarUrl: string | null } {
  const { session } = useAuth();
  const meta = (session?.user.user_metadata ?? {}) as Record<string, unknown>;
  const userName =
    (typeof meta.full_name === 'string' && meta.full_name) ||
    (typeof meta.name === 'string' && meta.name) ||
    (typeof session?.user.email === 'string' && session.user.email) ||
    'You';
  const avatarUrl =
    (typeof meta.avatar_url === 'string' && meta.avatar_url) ||
    (typeof meta.picture === 'string' && meta.picture) ||
    null;
  return { userName, avatarUrl };
}
