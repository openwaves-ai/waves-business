import { beforeEach, describe, expect, it, vi } from 'vitest';
import { INVITE_HOST } from '@/lib/webUrl';

const native = vi.hoisted(() => ({
  platform: { OS: 'ios' },
  requireOptionalNativeModule: vi.fn(),
}));

vi.mock('react-native', () => ({ Platform: native.platform }));
vi.mock('expo', () => ({ requireOptionalNativeModule: native.requireOptionalNativeModule }));

const { cameraAvailable, tokenFromScan } = await import('../src/lib/qrScan');

beforeEach(() => {
  native.platform.OS = 'ios';
  native.requireOptionalNativeModule.mockReset();
});

describe('cameraAvailable', () => {
  it('requires an iOS or Android binary that actually includes ExpoCamera', () => {
    native.requireOptionalNativeModule.mockReturnValue({});
    native.platform.OS = 'ios';
    expect(cameraAvailable()).toBe(true);

    native.platform.OS = 'android';
    expect(cameraAvailable()).toBe(true);

    native.platform.OS = 'web';
    expect(cameraAvailable()).toBe(false);
    expect(native.requireOptionalNativeModule).toHaveBeenCalledTimes(2);
  });

  it('returns false for native dev clients built without the camera module', () => {
    native.platform.OS = 'android';
    native.requireOptionalNativeModule.mockReturnValue(null);

    expect(cameraAvailable()).toBe(false);
  });
});

describe('tokenFromScan', () => {
  it('extracts tokens from the supported HTTPS and app deep-link invite URLs', () => {
    expect(tokenFromScan(` https://${INVITE_HOST}/join?token=abc123 `)).toBe('abc123');
    expect(tokenFromScan(`https://${INVITE_HOST.toUpperCase()}/join/?token=a%20b`)).toBe('a b');
    expect(tokenFromScan('wavesbusiness://join?token=wave-token')).toBe('wave-token');
    expect(tokenFromScan('wavesbusiness:///join?token=triple-slash')).toBe('triple-slash');
  });

  it('reads the fragment form the invite QR actually paints', () => {
    // `groupJoinLink` writes `…/join#<token>`: the token stays in the fragment
    // so it never reaches a server, a proxy or a Referer header. This is the
    // shape every QR in the app encodes, so it is the one that matters most.
    expect(tokenFromScan(`https://${INVITE_HOST}/join#frag-token`)).toBe('frag-token');
    expect(tokenFromScan(` https://${INVITE_HOST.toUpperCase()}/join/#a%20b `)).toBe('a b');
    expect(tokenFromScan('wavesbusiness://join#deep-frag')).toBe('deep-frag');
    expect(tokenFromScan('wavesbusiness:///join#triple-frag')).toBe('triple-frag');
  });

  it('reads the older path form the web app still serves', () => {
    expect(tokenFromScan(`https://${INVITE_HOST}/join/path-token`)).toBe('path-token');
    expect(tokenFromScan(`https://${INVITE_HOST}/join/path-token/`)).toBe('path-token');
    expect(tokenFromScan('wavesbusiness://join/deep-path')).toBe('deep-path');
    expect(tokenFromScan('wavesbusiness:///join/triple-path')).toBe('triple-path');
  });

  it('rejects join URLs that carry no token in any of the three places', () => {
    for (const data of [
      `https://${INVITE_HOST}/join`,
      `https://${INVITE_HOST}/join/`,
      `https://${INVITE_HOST}/join#`,
      `https://${INVITE_HOST}/join#%20`,
      // A token is one path segment; a deeper path is some other page of ours.
      `https://${INVITE_HOST}/join/a/b`,
      'wavesbusiness://join',
    ]) {
      expect(tokenFromScan(data)).toBeNull();
    }
  });

  it('rejects unrelated hosts, paths, schemes and blank token values', () => {
    for (const data of [
      '',
      'not a url',
      `http://${INVITE_HOST}/join?token=abc`,
      'https://evil.example/join?token=abc',
      `https://${INVITE_HOST}/not-join?token=abc`,
      'wavesbusiness://evil.example/join?token=abc',
      // The personal app's own links.
      'waves://join#abc',
      'waves:///join/abc',
      'waves://join?token=abc',
      'exp+waves://join#abc',
      'mailto:test@example.com?token=abc',
      `https://${INVITE_HOST}/join?token=`,
      `https://${INVITE_HOST}/join?token=%20%20`,
    ]) {
      expect(tokenFromScan(data)).toBeNull();
    }
  });

  it('refuses a link whose shapes name different tokens instead of picking a winner', () => {
    // This test used to assert the opposite, and the reason it did has since
    // inverted — so if you are here to "fix" it back, read this first.
    //
    // When `?token=` was the shape the app wrote, a `#…` bolted on afterwards
    // was the suspicious half, and preferring the query was preferring the real
    // token. The app now writes `…/join#<token>` and nothing else, and
    // `apps/business-web/src/app/join/page.tsx` reads `window.location.hash` and never
    // looks at the query at all. So the query is now the half that can only
    // have been added by somebody, and query-first would have meant one link
    // joining two different groups depending on whether it was opened in a
    // browser or on the phone.
    //
    // Preferring the fragment fixes the disagreement with the web. Refusing
    // outright fixes something the ordering alone cannot: whichever shape loses
    // is the one the person can see in the link they were sent, so any winner
    // is a token they did not choose. A genuine link carries exactly one shape,
    // so there is nothing real to lose by refusing.
    expect(tokenFromScan(`https://${INVITE_HOST}/join?token=EVIL#GENUINE`)).toBeNull();
    expect(tokenFromScan(`https://${INVITE_HOST}/join?token=abc#token=evil`)).toBeNull();
    expect(tokenFromScan(`https://${INVITE_HOST}/join?other=1&token=abc#frag`)).toBeNull();
    expect(tokenFromScan(`https://${INVITE_HOST}/join/path-token#frag`)).toBeNull();
    expect(tokenFromScan(`https://${INVITE_HOST}/join/path-token?token=query-token`)).toBeNull();
  });

  it('accepts two shapes that agree, because nothing is in dispute', () => {
    expect(tokenFromScan(`https://${INVITE_HOST}/join/same?token=same`)).toBe('same');
    expect(tokenFromScan(`https://${INVITE_HOST}/join?token=same#same`)).toBe('same');
    // Percent-encoding is a spelling, not a different token: both sides are
    // compared after decoding.
    expect(tokenFromScan(`https://${INVITE_HOST}/join?token=a%20b#a b`)).toBe('a b');
  });

  it('treats a shape that cleans away to nothing as absent, not as an empty answer', () => {
    // A chat client that rewrites a forwarded link into `?token=` with nothing
    // in it must not blank out the token that is really there in the fragment.
    expect(tokenFromScan(`https://${INVITE_HOST}/join?token=%20%20#realtoken`)).toBe('realtoken');
    expect(tokenFromScan(`https://${INVITE_HOST}/join?token=#realtoken`)).toBe('realtoken');
    expect(tokenFromScan(`https://${INVITE_HOST}/join?token=abc#`)).toBe('abc');
  });

  it('keeps malformed percent-encoding as the trimmed raw non-empty token', () => {
    expect(tokenFromScan(`https://${INVITE_HOST}/join?token=%E0%A4%A`)).toBe('%E0%A4%A');
    expect(tokenFromScan(`https://${INVITE_HOST}/join?token=%E0%A4%A%20`)).toBe('%E0%A4%A%20');
  });

  it('rejects non-invite QR payloads quickly even in a large scan batch', () => {
    const payloads = Array.from({ length: 1_000 }, (_, index) =>
      index === 999 ? `https://${INVITE_HOST}/join?token=last` : `https://example.com/${index}`,
    );

    const tokens = payloads.map(tokenFromScan).filter((token): token is string => token !== null);

    expect(tokens).toEqual(['last']);
  });
});
