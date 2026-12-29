// @vitest-environment happy-dom
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

type Listener = (s: unknown) => void;
const state = {
  session: null as unknown,
  listener: null as Listener | null,
  unsubscribed: 0,
  calls: [] as { name: string; args: unknown[] }[],
  signOutFails: false,
};
const rec =
  (name: string, out: unknown = undefined) =>
  async (...args: unknown[]) => {
    state.calls.push({ name, args });
    return out;
  };

beforeAll(() => {
  vi.doMock('@/lib/waves', () => ({
    waves: {
      session: async () => state.session,
      onAuthChange: (fn: Listener) => {
        state.listener = fn;
        return () => {
          state.unsubscribed += 1;
        };
      },
      signInWithGoogle: rec('google'),
      signInWithGoogleCredential: rec('googleCredential'),
      signInWithApple: rec('apple'),
      signInWithEmail: rec('email'),
      verifyEmailCode: rec('verify'),
      withPassword: rec('password', { confirmEmail: true }),
      signOut: async () => {
        await rec('signOut')();
        if (state.signOutFails) throw new Error('Failed to fetch');
      },
    },
  }));
});

afterEach(() => {
  cleanup();
  state.session = null;
  state.listener = null;
  state.calls = [];
  state.signOutFails = false;
});

async function load() {
  return import('../../../src/lib/auth');
}

describe('AuthProvider', () => {
  it('refuses useAuth outside the provider', async () => {
    const { useAuth } = await load();
    function Bare() {
      useAuth();
      return null;
    }
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => render(<Bare />)).toThrow(/inside AuthProvider/);
  });

  it('reads the session, names the account and routes every sign-in to the client', async () => {
    const { AuthProvider, useAuth, useAccount } = await load();
    state.session = {
      user: {
        id: 'u1',
        email: 'ana@example.com',
        is_anonymous: false,
        user_metadata: { name: 'Ana N', picture: 'http://img/p.png' },
      },
    };
    let auth: ReturnType<typeof useAuth> | null = null;
    function Probe() {
      auth = useAuth();
      const { userName, avatarUrl } = useAccount();
      return (
        <p>
          {auth.loading ? 'loading' : 'ready'}|{userName}|{avatarUrl}|{auth.profileId}
        </p>
      );
    }
    const { unmount } = render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );
    await screen.findByText(/ready\|Ana N\|http:\/\/img\/p.png\|u1/);
    await act(async () => {
      await auth!.signInWithGoogle();
      await auth!.signInWithGoogleCredential('id', 'nonce');
      await auth!.signInWithApple();
      await auth!.signInWithEmail('a@b.c');
      await auth!.verifyEmailCode('a@b.c', '123456');
      expect(await auth!.withPassword('a@b.c', 'pw', 'sign_up')).toEqual({ confirmEmail: true });
      await auth!.signOut();
    });
    const names = state.calls.map((c) => c.name);
    expect(names).toEqual([
      'google',
      'googleCredential',
      'apple',
      'email',
      'verify',
      'password',
      'signOut',
    ]);
    expect(String(state.calls[0]!.args[0])).toMatch(/\/auth\/callback$/);
    expect(state.calls[4]!.args).toEqual(['a@b.c', '123456', 'email']);
    expect(window.localStorage.getItem('waves.oauthProvider')).toContain('apple');
    unmount();
    expect(state.unsubscribed).toBeGreaterThan(0);
  });

  function Door() {
    const { session, loading, profileId } = auth.useAuth();
    if (session?.user.is_anonymous) shownGuest = true;
    return <p>{loading ? 'loading' : session ? `in:${profileId}` : 'door'}</p>;
  }
  let auth: Awaited<ReturnType<typeof load>>;
  let shownGuest = false;
  const guest = (id: string) => ({ user: { id, is_anonymous: true, user_metadata: {} } });
  const signOuts = () => state.calls.filter((c) => c.name === 'signOut').length;
  async function open() {
    auth = await load();
    shownGuest = false;
    render(
      <auth.AuthProvider>
        <Door />
      </auth.AuthProvider>,
    );
    await waitFor(() => expect(state.listener).not.toBeNull());
  }

  it('lets the subscription win over the first read', async () => {
    await open();
    act(() => state.listener!({ user: { id: 'u2', is_anonymous: false, user_metadata: {} } }));
    await screen.findByText('in:u2');
    act(() => state.listener!(null));
    await screen.findByText('door');
  });

  it('signs out an anonymous session found in the browser, and shows the door', async () => {
    window.localStorage.setItem('waves.guestJoins', '{}');
    state.session = guest('g1');
    await open();
    await screen.findByText('door');
    expect(signOuts()).toBe(1);
    expect(shownGuest).toBe(false);
    expect(window.localStorage.getItem('waves.guestJoins')).toBeNull();
  });

  it('does the same when one appears later, and lets a real account in afterwards', async () => {
    await open();
    await screen.findByText('door');
    await act(async () => state.listener!(guest('g2')));
    await screen.findByText('door');
    expect(signOuts()).toBe(1);
    expect(shownGuest).toBe(false);
    act(() => state.listener!({ user: { id: 'u1', is_anonymous: false, user_metadata: {} } }));
    await screen.findByText('in:u1');
  });

  it('neither loops nor breaks when the sign-out fails', async () => {
    state.signOutFails = true;
    state.session = guest('g3');
    await open();
    await screen.findByText('door');
    // The client goes on announcing the session it could not end.
    await act(async () => state.listener!(guest('g3')));
    await act(async () => state.listener!(guest('g3')));
    await screen.findByText('door');
    expect(signOuts()).toBe(1);
    expect(shownGuest).toBe(false);
  });
});
