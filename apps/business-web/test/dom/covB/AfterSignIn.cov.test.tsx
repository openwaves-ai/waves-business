// @vitest-environment happy-dom
import { waitFor } from '@testing-library/react';
import { beforeAll, describe, expect, it } from 'vitest';

import { api, installDom, mount } from '../harness';

beforeAll(installDom);

const KEY = 'waves.afterSignIn';

describe('AfterSignIn', () => {
  it('does nothing when nothing is queued', async () => {
    const { AfterSignIn } = await import('../../../src/components/AfterSignIn');
    window.localStorage.removeItem(KEY);
    mount(<AfterSignIn />);
    await new Promise((r) => setTimeout(r, 20));
    expect(api.router.replace).not.toHaveBeenCalled();
  });

  it('returns to a waiting join link', async () => {
    const { AfterSignIn } = await import('../../../src/components/AfterSignIn');
    window.localStorage.setItem(
      KEY,
      JSON.stringify({ kind: 'join', token: 'a b', at: Date.now() }),
    );
    mount(<AfterSignIn />);
    await waitFor(() => expect(api.router.replace).toHaveBeenCalledWith('/join?resume=1#a%20b'));
  });

  it('drops a list of groups an old guest session queued', async () => {
    const { AfterSignIn } = await import('../../../src/components/AfterSignIn');
    window.localStorage.setItem(
      KEY,
      JSON.stringify({ kind: 'rejoin', tokens: ['t1'], at: Date.now(), attempts: 0 }),
    );
    mount(<AfterSignIn />);
    await waitFor(() => expect(window.localStorage.getItem(KEY)).toBeNull());
    expect(api.calls.filter((c) => c.path === 'acceptInvite')).toHaveLength(0);
    expect(api.router.replace).not.toHaveBeenCalled();
  });
});
