import { afterEach, describe, expect, it } from 'vitest';

import { certFingerprints, GET } from '../src/app/.well-known/assetlinks.json/route';

const FP = Array.from({ length: 32 }, () => 'AB').join(':');

afterEach(() => delete process.env.ANDROID_APP_CERT_SHA256);

describe('assetlinks.json', () => {
  it('claims nothing until this app has its own certificates', async () => {
    delete process.env.ANDROID_APP_CERT_SHA256;
    expect(await GET().json()).toEqual([]);
  });

  it('lists the configured certificates for this package, dropping malformed ones', async () => {
    process.env.ANDROID_APP_CERT_SHA256 = `${FP.toLowerCase()}, nonsense`;
    expect(certFingerprints()).toEqual([FP]);
    const [statement] = (await GET().json()) as {
      target: { package_name: string; sha256_cert_fingerprints: string[] };
    }[];
    expect(statement?.target.package_name).toBe('app.waves.business');
    expect(statement?.target.sha256_cert_fingerprints).toEqual([FP]);
  });
});
