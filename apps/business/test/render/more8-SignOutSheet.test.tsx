import { describe, expect, it, vi } from 'vitest';
import './setup-extra-more8';

import { SignOutSheet } from '@/components/SignOutSheet';
import { personalScope } from '@waves/core';
import { html } from './render';

const syncState = vi.hoisted(() => ({ queue: [] as any[] }));
vi.mock('@/lib/auth', () => ({
  useAuth: () => ({
    session: { user: { id: 'u1', email: 'asha@example.test' } },
  }),
}));
vi.mock('@/sync', () => ({
  SyncStatus: { Offline: 'offline', Metered: 'metered' },
  useSync: () => ({ mirror: {}, queue: syncState.queue, status: 'online', flush: vi.fn() }),
}));

describe('SignOutSheet', () => {
  it('shows the low risk copy when there is nothing unsent', () => {
    syncState.queue = [];
    const out = html(<SignOutSheet visible onClose={() => {}} onSignOut={() => {}} />);
    expect(out).toContain('asha@example.test');
    expect(out).toContain('Sign out?');
    expect(out).toContain('Every change on this device has reached your account.');
  });

  it('names personal changes that have not left the phone', () => {
    syncState.queue = [{ groupId: personalScope('u1'), seq: 1 }];
    const out = html(<SignOutSheet visible onClose={() => {}} onSignOut={() => {}} />);
    expect(out).toMatch(/personal|change/i);
    expect(out).toContain('not reached your account');
  });
});
