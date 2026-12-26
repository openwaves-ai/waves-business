import { describe, expect, it, vi } from 'vitest';

vi.mock('@react-native-async-storage/async-storage', () => ({
  default: { getItem: vi.fn(), setItem: vi.fn() },
}));
vi.mock('react-native', () => ({ Platform: { OS: 'android' }, Linking: {} }));
vi.mock('@/lib/push', () => ({
  enablePush: vi.fn(),
  pushPermissionDetail: vi.fn(),
  PushPermission: { Granted: 'granted', Denied: 'denied', Undetermined: 'undetermined' },
}));

const { shouldAskNotifications } = await import('../src/lib/firstRunPermissions');

const ask = (permission: string, canAskAgain = true) =>
  shouldAskNotifications({ permission: permission as never, canAskAgain });

describe('first-run permissions', () => {
  it('asks for notifications while undecided', () => {
    expect(ask('undetermined')).toBe(true);
  });
  it('skips what is granted, and what the system will not ask again', () => {
    expect(ask('granted')).toBe(false);
    expect(ask('denied', false)).toBe(false);
  });
});
