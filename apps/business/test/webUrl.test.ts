/**
 * `WEB_URL` is read from `process.env.EXPO_PUBLIC_WEB_URL` at module load, so
 * exercising an override means setting the env var and reloading the module
 * fresh — `vi.resetModules()` plus a dynamic `import()`, same pattern as
 * `watchSendFailure.test.ts`.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';

import linkHost from '../link-host.json';

const ENV_KEY = 'EXPO_PUBLIC_WEB_URL';

/** The module as built with this setting; most tests here read it as it is before the switch. */
async function loadWith(value: string | undefined, current = 'app.wavs.co.in') {
  if (value === undefined) delete process.env[ENV_KEY];
  else process.env[ENV_KEY] = value;
  vi.resetModules();
  vi.doMock('../link-host.json', () => ({ default: { ...linkHost, current } }));
  return import('@/lib/webUrl');
}

afterEach(() => {
  delete process.env[ENV_KEY];
  vi.doUnmock('../link-host.json');
  vi.resetModules();
});

describe('WEB_URL', () => {
  it('defaults to the site’s real domain when unset', async () => {
    const mod = await loadWith(undefined);
    expect(mod.WEB_URL).toBe('https://app.wavs.co.in');
    expect(mod.INVITE_BASE).toBe('https://app.wavs.co.in/join');
    expect(mod.INVITE_HOST).toBe('app.wavs.co.in');
  });

  it('takes a clean origin override as-is', async () => {
    const mod = await loadWith('https://staging.example.com');
    expect(mod.WEB_URL).toBe('https://staging.example.com');
    expect(mod.INVITE_BASE).toBe('https://staging.example.com/join');
    expect(mod.INVITE_HOST).toBe('staging.example.com');
  });

  /**
   * The bug a review pass caught: `INVITE_BASE` assumes it can append `/join`
   * to `WEB_URL` and get exactly that path back. A misconfigured override
   * carrying its own path would otherwise produce `.../app/join`, which
   * `tokenFromScan`'s hardcoded `path !== '/join'` check would then reject —
   * including the app's own freshly generated links.
   */
  it('strips a path, query and fragment off an override to just its origin', async () => {
    const mod = await loadWith('https://staging.example.com/app/sub?x=1#y');
    expect(mod.WEB_URL).toBe('https://staging.example.com');
    expect(mod.INVITE_BASE).toBe('https://staging.example.com/join');
  });

  it('falls back to the default rather than shipping a broken URL', async () => {
    const mod = await loadWith('not a url at all');
    expect(mod.WEB_URL).toBe('https://app.wavs.co.in');
  });

  it('builds a join link with the token as the fragment', async () => {
    const mod = await loadWith(undefined);
    expect(mod.groupJoinLink('abc123')).toBe('https://app.wavs.co.in/join#abc123');
  });
});

describe('incoming hosts', () => {
  it('accepts the configured host and the legacy hosts, nothing else', async () => {
    const mod = await loadWith('https://app.example.org');
    expect(mod.groupJoinLink('t')).toBe('https://app.example.org/join#t');
    expect(mod.INVITE_HOSTS.has('app.example.org')).toBe(true);
    expect(mod.INVITE_HOSTS.has('app.wavs.co.in')).toBe(true);
    expect(mod.INVITE_HOSTS.has('evil.example')).toBe(false);
  });

  // The scanner and "paste a link" both read a link with `tokenFromScan`.
  const read = async (current: string) => {
    const mod = await loadWith(undefined, current);
    const { tokenFromScan } = await import('@/lib/inviteLink');
    return {
      own: tokenFromScan(mod.groupJoinLink('t')),
      waves: ['app.wavs.co.in', 'wavs.co.in', 'www.wavs.co.in'].map((host) =>
        tokenFromScan(`https://${host}/join#t`),
      ),
      intended: tokenFromScan(`https://${linkHost.intended}/join#t`),
    };
  };

  it('reads the Waves hosts while the link host has not been switched', async () => {
    expect(await read('app.wavs.co.in')).toEqual({
      own: 't',
      waves: ['t', 't', 't'],
      intended: null,
    });
  });

  it('stops reading them by itself once `current` is switched', async () => {
    expect(await read(linkHost.intended)).toEqual({
      own: 't',
      waves: [null, null, null],
      intended: 't',
    });
  });
});
