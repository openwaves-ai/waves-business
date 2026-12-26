// @vitest-environment happy-dom
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { api, installDom, mount } from '../harness';
import { EXPENSES, MEMBERS, seedGroup } from '../fixtures';

beforeAll(installDom);
const realConfirm = window.confirm;
afterEach(() => {
  window.confirm = realConfirm;
});

type Loader = () => Promise<{ default: React.ComponentType<Record<string, unknown>> }>;
const loaders = import.meta.glob('../../../src/app/**/page.tsx') as Record<string, Loader>;
async function open(route: string) {
  const Page = (await loaders[`../../../src/app${route}/page.tsx`]!()).default;
  return mount(<Page params={Promise.resolve(api.params)} searchParams={Promise.resolve({})} />);
}
const calls = (name: string) => api.calls.filter((c) => c.path === name);

describe('sign-in callback', () => {
  it('exchanges the code and goes home', async () => {
    window.history.pushState({}, '', '/auth/callback?code=abc123');
    api.handlers['auth.exchangeCodeForSession'] = () => ({ data: {}, error: null });
    await open('/auth/callback');
    await waitFor(() => expect(api.router.replace).toHaveBeenCalledWith('/'));
    expect(calls('auth.exchangeCodeForSession')[0]!.args).toEqual(['abc123']);
  });

  it('says so when the provider sent an error', async () => {
    window.history.pushState({}, '', '/auth/callback?error=access_denied&error_description=Nope');
    await open('/auth/callback');
    expect((await screen.findAllByText(/Could not sign in|try again/i)).length).toBeGreaterThan(0);
    expect(api.router.replace).not.toHaveBeenCalled();
  });

  it('says so when no session came back', async () => {
    window.history.pushState({}, '', '/auth/callback');
    api.handlers['auth.getSession'] = () => ({ data: { session: null }, error: null });
    await open('/auth/callback');
    expect((await screen.findAllByText(/Could not sign in|try again/i)).length).toBeGreaterThan(0);
  });
});

describe('delete account', () => {
  it('shows what would be erased before anything happens', async () => {
    seedGroup();
    api.handlers.erasurePreview = () => ({
      groups_count: 7,
      expenses_authored: 42,
      settlements_involved: 3,
      outstanding_currencies: ['INR'],
    });
    await open('/settings/delete-account');
    await waitFor(() => expect(document.body.textContent).toContain('42'));
    expect(document.body.textContent).toContain('INR');
    expect(calls('deleteMyAccount')).toHaveLength(0);
  });
});
