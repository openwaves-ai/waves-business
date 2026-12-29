// @vitest-environment happy-dom
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeAll, describe, expect, it } from 'vitest';

import { api, installDom, mount } from '../harness';

beforeAll(installDom);

async function open(query: string) {
  window.history.replaceState({}, '', `/auth/callback${query}`);
  const Page = (await import('../../../src/app/auth/callback/page')).default;
  return mount(<Page />);
}
const called = (p: string) => api.calls.filter((c) => c.path === p);

describe('auth callback', () => {
  it('exchanges a code and goes home', async () => {
    api.handlers['auth.exchangeCodeForSession'] = () => ({ error: null });
    await open('?code=abc');
    await waitFor(() => expect(api.router.replace).toHaveBeenCalledWith('/'));
    expect(called('auth.exchangeCodeForSession')[0]!.args[0]).toBe('abc');
  });

  it('shows a friendly error when the exchange fails', async () => {
    api.handlers['auth.exchangeCodeForSession'] = () => ({ error: new Error('bad grant') });
    await open('?code=abc');
    await screen.findByText(/sign/i, { selector: 'p.error' });
    expect(api.router.replace).not.toHaveBeenCalled();
  });

  it('treats an empty redirect with a live session (an identity link) as success', async () => {
    api.handlers['auth.getSession'] = () => ({ data: { session: { user: { id: 'u1' } } } });
    await open('');
    await waitFor(() => expect(api.router.replace).toHaveBeenCalledWith('/'));
  });

  it('reports an empty redirect with no session, and a provider refusal', async () => {
    api.handlers['auth.getSession'] = () => ({ data: { session: null } });
    const { unmount } = await open('');
    expect((await screen.findByText(/./, { selector: 'p.error' })).textContent).not.toMatch(
      /without a code/,
    );
    unmount();
    await open('#error=access_denied&error_description=Nope');
    await screen.findByText(/./, { selector: 'p.error' });
    expect(api.router.replace).not.toHaveBeenCalled();
  });

  it('says so when the login being linked is another account’s, and leads back', async () => {
    window.localStorage.setItem('waves.oauthProvider', JSON.stringify('apple'));
    await open('?error=server_error&error_code=identity_already_exists');
    await screen.findByText('This Apple account already has a Waves account');
    expect(document.body.textContent).not.toMatch(/guest/i);
    // The account signed in here is left as it is.
    expect(called('auth.signOut')).toHaveLength(0);
    fireEvent.click(screen.getByText('Back'));
    expect(api.router.replace).toHaveBeenCalledWith('/settings/account');
    window.localStorage.removeItem('waves.oauthProvider');
  });
});
