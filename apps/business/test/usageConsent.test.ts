/**
 * Usage counts wait for a yes (Apple 5.1.1(ii)): nothing is sent, and Play is not
 * asked about the install, before it; a no holds at once; each account has its own.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
  /** Outlives `vi.resetModules`, as a phone's storage outlives a restart. */
  disk: new Map<string, string>(),
  broken: false,
  rpc: vi.fn(async (_name: string, _args: { p_name: string }) => ({ error: null })),
  campaign: vi.fn(async () => ({})),
}));
vi.mock('@react-native-async-storage/async-storage', () => {
  const work = async <T>(job: () => T): Promise<T> => {
    if (h.broken) throw new Error('disk');
    return job();
  };
  return {
    default: {
      getItem: (key: string) => work(() => h.disk.get(key) ?? null),
      setItem: (key: string, value: string) => work(() => void h.disk.set(key, value)),
      removeItem: (key: string) => work(() => void h.disk.delete(key)),
    },
  };
});
vi.mock('react-native', () => ({ Platform: { OS: 'android' } }));
vi.mock('expo-crypto', () => ({ randomUUID: () => '3f2b8c1e-5d4a-4e7b-9c6a-1b2c3d4e5f60' }));
vi.mock('@/lib/backend', () => ({
  backend: {
    schema() {
      return this;
    },
    rpc: h.rpc,
  },
  backendConfigured: true,
}));
vi.mock('@/lib/buildIdentity', () => ({ buildIdentity: () => ({ version: '1.0.0' }) }));
vi.mock('@/lib/installReferrer', () => ({ installCampaign: h.campaign }));
vi.mock('@/lib/dialog', () => ({ useDialog: vi.fn() }));
vi.mock('@/lib/firstRunPermissions', () => ({ askFirstRunPermissions: vi.fn() }));
vi.mock('@/lib/afterInteractions', () => ({ InteractionManager: {} }));
vi.mock('@/i18n', () => ({ useStrings: vi.fn() }));

const words = {
  usageAskTitle: 'title',
  usageAskBody: 'body',
  usageAskYes: 'yes',
  usageAskNo: 'no',
} as never;
const flush = () => new Promise((resolve) => setTimeout(resolve, 5));
const sent = () => h.rpc.mock.calls.map((call) => call[1].p_name);

/** A fresh start of the app; what was stored stays. */
async function launch() {
  vi.resetModules();
  h.rpc.mockClear();
  h.campaign.mockClear();
  return {
    ...(await import('../src/lib/events')),
    ...(await import('../src/lib/usageConsent')),
    ...(await import('../src/lib/firstRunAsks')),
    ...(await import('../src/lib/dialogQueue')),
  };
}

beforeEach(() => {
  h.disk.clear();
  h.broken = false;
});

describe('usage counts', () => {
  it('sends nothing signed out, nor signed in before an answer, not even the install', async () => {
    const app = await launch();
    app.track('signup_started', { method: 'phone' });
    app.trackInstallOnce();
    await app.setUsageOwner('asha');
    app.track('screen_viewed', { screen: 'index' });
    app.trackFeature('group_created');
    app.trackInstallOnce();
    await flush();
    expect(app.usageChoice()).toBe('unasked');
    expect(h.rpc).not.toHaveBeenCalled();
    expect(h.campaign).not.toHaveBeenCalled();
  });

  it('counts after a yes, and never sends what happened before it', async () => {
    const app = await launch();
    await app.setUsageOwner('asha');
    app.trackFeature('group_created');
    const ask = vi.fn(async () => app.DIALOG_CONFIRM);
    await app.askUsageCounts('asha', ask, words);
    await flush();
    expect(ask).toHaveBeenCalledTimes(1);
    expect(sent()).toEqual(['app_installed']);
    app.track('screen_viewed', { screen: 'index' });
    await flush();
    expect(sent()).toEqual(['app_installed', 'screen_viewed']);
  });

  it('remembers the answer and does not ask again', async () => {
    let app = await launch();
    await app.askUsageCounts('asha', async () => app.DIALOG_CANCEL, words);
    app = await launch();
    const ask = vi.fn();
    await app.askUsageCounts('asha', ask, words);
    app.track('screen_viewed', { screen: 'index' });
    await flush();
    expect(ask).not.toHaveBeenCalled();
    expect(app.usageChoice()).toBe('off');
    expect(h.rpc).not.toHaveBeenCalled();
  });

  it('takes a dismissed question as no, but one that was never shown as no answer', async () => {
    let app = await launch();
    await app.askUsageCounts('asha', async () => app.DIALOG_UNASKED, words);
    expect(app.usageChoice()).toBe('unasked');
    await app.askUsageCounts('asha', async () => null, words);
    expect(app.usageChoice()).toBe('off');
    app = await launch();
    await app.setUsageOwner('asha');
    expect(app.usageChoice()).toBe('off');
  });

  it('stops an event already on its way when the switch goes off', async () => {
    const app = await launch();
    await app.setUsageOwner('asha');
    await app.setUsageChoice('asha', true);
    app.track('screen_viewed', { screen: 'index' }); // now reading the install id
    void app.setUsageChoice('asha', false);
    await flush();
    expect(h.rpc).not.toHaveBeenCalled();
  });

  it('keeps one answer per account on a shared phone', async () => {
    const app = await launch();
    await app.setUsageOwner('asha');
    await app.setUsageChoice('asha', true);
    await app.setUsageOwner('ravi');
    expect(app.usageChoice()).toBe('unasked');
    // An answer that arrives after the account changed is filed under its own account.
    await app.setUsageChoice('asha', true);
    expect(app.usageAllowed()).toBe(false);
    await app.setUsageOwner(null);
    expect(app.usageAllowed()).toBe(false);
    await app.setUsageOwner('asha');
    expect(app.usageAllowed()).toBe(true);
    await app.forgetUsageChoice('asha');
    expect(h.disk.has('waves.usage_counts.asha')).toBe(false);
  });

  it('counts nothing when the answer cannot be read, and says when it cannot be stored', async () => {
    const app = await launch();
    h.broken = true;
    await app.setUsageOwner('asha');
    expect(app.usageChoice()).toBe('off');
    expect(await app.setUsageChoice('asha', true)).toBe(false);
  });
});
