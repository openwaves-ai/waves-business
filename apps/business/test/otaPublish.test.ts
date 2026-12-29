/**
 * Publishing an update, run as the workflow runs it. What matters: only a Waves Business update
 * gets out, only signed with the key the app trusts, and no secret is ever printed.
 */

import { spawnSync } from 'node:child_process';
import { createHash, createVerify, X509Certificate } from 'node:crypto';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import identity from '../ota-identity.json';

const root = join(__dirname, '..');
const temp = mkdtempSync(join(tmpdir(), 'business-ota-'));
const dist = join(temp, 'dist');
const out = join(temp, 'out');

function run(script: string, args: string[], env: Record<string, string> = {}) {
  const done = spawnSync(process.execPath, [join(root, 'scripts', script), ...args], {
    encoding: 'utf8',
    cwd: root,
    // Nothing from the real environment: no credential of this computer can be used.
    env: {
      PATH: process.env.PATH,
      SystemRoot: process.env.SystemRoot,
      TEMP: tmpdir(),
      ...env,
    } as unknown as NodeJS.ProcessEnv,
  });
  return { code: done.status, text: done.stdout + done.stderr };
}

const keyPair = (name: string) => {
  const files = { key: join(temp, `${name}-key.pem`), cert: join(temp, `${name}-cert.pem`) };
  const made = run('ota-keys.mjs', ['generate', '--key', files.key, '--cert', files.cert]);
  expect(made.text).not.toContain('PRIVATE KEY-');
  expect(made.code).toBe(0);
  return { ...files, pem: readFileSync(files.key, 'utf8') };
};
let own: ReturnType<typeof keyPair>;
let other: ReturnType<typeof keyPair>;

const config = {
  slug: identity.slug,
  owner: identity.owner,
  runtimeVersion: 'business-1',
  ios: { bundleIdentifier: identity.package },
  android: { package: identity.package },
  extra: { eas: { projectId: identity.projectId } },
};

/** What the export job hands over, with one thing changed. */
function exported(change: object = {}, inputs: object = {}) {
  writeFileSync(
    join(dist, 'ota-inputs.json'),
    JSON.stringify({
      config: { ...config, ...change },
      runtimes: { android: 'business-1' },
      channel: 'preview',
      local: false,
      ...inputs,
    }),
  );
}

const REAL = {
  BUSINESS_OTA_R2_ACCOUNT_ID: 'account.invalid',
  BUSINESS_OTA_R2_ACCESS_KEY_ID: 'id',
  BUSINESS_OTA_R2_SECRET_ACCESS_KEY: 'hidden-r2-secret',
  BUSINESS_OTA_R2_BUCKET: identity.bucket,
  BUSINESS_OTA_ASSET_BASE_URL: 'https://updates.invalid',
};
const publish = (args: string[], env: Record<string, string>) =>
  run(
    'ota-publish.mjs',
    ['--dist', dist, '--platform', 'android', '--channel', 'preview', ...args],
    env,
  );
const local = (env: Record<string, string> = {}) =>
  publish(['--out', out, '--cert', own.cert], {
    BUSINESS_OTA_PRIVATE_KEY: own.pem,
    BUSINESS_OTA_ASSET_BASE_URL: 'http://localhost:54390',
    ...env,
  });

beforeAll(() => {
  own = keyPair('own');
  other = keyPair('other');
  mkdirSync(join(dist, 'assets'), { recursive: true });
  writeFileSync(join(dist, 'main.hbc'), 'the bundle');
  writeFileSync(join(dist, 'assets/abc'), 'a picture');
  writeFileSync(
    join(dist, 'metadata.json'),
    JSON.stringify({
      fileMetadata: {
        android: { bundle: 'main.hbc', assets: [{ path: 'assets/abc', ext: 'png' }] },
      },
    }),
  );
});
beforeEach(() => {
  rmSync(out, { recursive: true, force: true });
  exported();
});
afterAll(() => rmSync(temp, { recursive: true, force: true }));

describe('an update for a local try', () => {
  it('is what the phone checks: signed by this key, and by no other', () => {
    const done = local();
    expect(done.text).toContain('written to');
    expect(done.code).toBe(0);

    const base = join(out, 'ota/business-1/preview/android');
    const { updateId, folder } = JSON.parse(readFileSync(join(base, 'latest.json'), 'utf8'));
    const text = readFileSync(join(base, updateId, 'manifest.json'), 'utf8');
    const signature = readFileSync(join(base, updateId, 'manifest.sig'), 'utf8');
    const accepted = (cert: string, body = text) =>
      createVerify('RSA-SHA256')
        .update(body)
        .verify(new X509Certificate(readFileSync(cert)).publicKey, signature, 'base64');
    expect(accepted(own.cert)).toBe(true);
    expect(accepted(own.cert, text.replace('business-1', 'business-2'))).toBe(false);
    expect(accepted(other.cert)).toBe(false);
    expect(accepted(join(root, 'certs/certificate.pem'))).toBe(false);

    const manifest = JSON.parse(text);
    expect(manifest).toMatchObject({
      id: updateId,
      runtimeVersion: 'business-1',
      metadata: { 'expo-channel-name': 'preview' },
    });
    expect(manifest.launchAsset).toMatchObject({
      url: `http://localhost:54390/ota/business-1/${folder}/main.hbc`,
      hash: createHash('sha256').update('the bundle').digest('base64url'),
    });
    expect(existsSync(join(out, `ota/business-1/${folder}/assets/abc`))).toBe(true);
    // A production phone finds nothing here.
    expect(readdirSync(join(out, 'ota/business-1')).sort()).toEqual([folder, 'preview'].sort());
  });

  it('holds no backslash after an export on Windows: a phone refuses the whole update for one', () => {
    const file = join(dist, 'metadata.json');
    const usual = readFileSync(file, 'utf8');
    writeFileSync(file, usual.replace('assets/abc', 'assets\\\\abc'));
    try {
      expect(JSON.parse(readFileSync(file, 'utf8')).fileMetadata.android.assets[0].path).toBe(
        'assets\\abc',
      );
      expect(local().code).toBe(0);
    } finally {
      writeFileSync(file, usual);
    }
    const base = join(out, 'ota/business-1/preview/android');
    const { updateId, folder } = JSON.parse(readFileSync(join(base, 'latest.json'), 'utf8'));
    const manifest = JSON.parse(readFileSync(join(base, updateId, 'manifest.json'), 'utf8'));
    expect(manifest.assets).toEqual([
      expect.objectContaining({
        key: 'abc',
        url: `http://localhost:54390/ota/business-1/${folder}/assets/abc`,
      }),
    ]);
  });

  it('is refused by the real publish, which it was not checked for', () => {
    exported({}, { local: true });
    const done = publish([], { ...REAL, BUSINESS_OTA_PRIVATE_KEY: own.pem });
    expect(done.text).toContain('it is for a local try');
    expect(done.code).toBe(1);
  });
});

describe('what is not Waves Business', () => {
  it.each<[string, object, object, RegExp]>([
    ['slug', { slug: 'waves' }, {}, /slug is waves/],
    ['project', { extra: { eas: { projectId: 'someone-else' } } }, {}, /projectId is someone-else/],
    ['package', { android: { package: 'app.waves.mobile' } }, {}, /package is app\.waves\.mobile/],
    [
      'runtime',
      { runtimeVersion: 'native-9' },
      { runtimes: { android: 'native-9' } },
      /runtime is native-9/,
    ],
    [
      'mixed runtime',
      {},
      { runtimes: { android: 'business-2' } },
      /runtime is business-2, not business-1/,
    ],
    ['other channel', {}, { channel: 'production' }, /prepared for production, not preview/],
  ])('is not published: %s', (_name, change, inputs, reason) => {
    exported(change, inputs);
    const done = local();
    expect(done.text).toMatch(reason);
    expect(done.code).toBe(1);
    expect(existsSync(out)).toBe(false);
  });

  it('has no channel besides the two', () => {
    expect(publish(['--channel', 'beta', '--dry-run'], {}).text).toContain('bad --channel beta');
  });

  it('is a key that is not the pair of the certificate in the app', () => {
    const done = publish([], { ...REAL, BUSINESS_OTA_PRIVATE_KEY: own.pem });
    expect(done.text).toContain('does not belong to the certificate in the app');
    expect(done.code).toBe(1);
    const broken = local({ BUSINESS_OTA_PRIVATE_KEY: '-----BEGIN PRIVATE KEY-----\nabcdef' });
    expect(broken.text).toContain('not a readable PEM private key');
    expect(broken.text).not.toContain('abcdef');
  });

  it('is a public update while the store build itself would be refused', async () => {
    const { assertReadyForPublic } = await import('../scripts/ota-identity.mjs');
    const host = (current: string, published: boolean) => () =>
      assertReadyForPublic({ current, intended: 'b.example', legal: { published } });
    expect(host('a.example', true)).toThrow(/still point to a\.example/);
    expect(host('b.example', false)).toThrow(/not published/);
    expect(host('b.example', true)).not.toThrow();
  });
});

describe('the bucket', () => {
  // A copy of the script beside its own certificate, so the key check passes without the real key.
  it('is the one of Waves Business, or nothing is sent', () => {
    const app = join(temp, 'app');
    mkdirSync(join(app, 'scripts'), { recursive: true });
    mkdirSync(join(app, 'certs'), { recursive: true });
    for (const file of readdirSync(join(root, 'scripts')).filter((f) => f.startsWith('ota-')))
      writeFileSync(join(app, 'scripts', file), readFileSync(join(root, 'scripts', file)));
    for (const file of ['ota-identity.json', 'link-host.json', 'native-fingerprint.json'])
      writeFileSync(join(app, file), readFileSync(join(root, file)));
    writeFileSync(join(app, 'certs/certificate.pem'), readFileSync(own.cert));
    const send = (bucket: string) =>
      spawnSync(
        process.execPath,
        [
          join(app, 'scripts/ota-publish.mjs'),
          '--dist',
          dist,
          '--platform',
          'android',
          '--channel',
          'preview',
        ],
        {
          encoding: 'utf8',
          env: {
            ...REAL,
            BUSINESS_OTA_R2_BUCKET: bucket,
            BUSINESS_OTA_PRIVATE_KEY: own.pem,
          } as unknown as NodeJS.ProcessEnv,
        },
      );
    const done = send('waves-ota');
    expect(done.stderr).toContain('the bucket is waves-ota, not waves-business-ota');
    expect(done.stderr + done.stdout).not.toMatch(/hidden-r2-secret|BEGIN/);
    expect(done.status).toBe(1);
  });
});

describe('the public values of the bundle', () => {
  it('are EXPO_PUBLIC_ lines only, and a refused line is not repeated', async () => {
    const { publicLines } = await import('../scripts/ota-public-env.mjs');
    const good = 'EXPO_PUBLIC_SENTRY_DSN=a\r\n\r\nEXPO_PUBLIC_REVENUECAT_IOS_KEY=b\n';
    expect(publicLines(good).lines).toEqual([
      'EXPO_PUBLIC_SENTRY_DSN=a',
      'EXPO_PUBLIC_REVENUECAT_IOS_KEY=b',
    ]);
    expect(publicLines(good).missing).toContain('EXPO_PUBLIC_GOOGLE_CLIENT_ID_WEB');
    expect(() => publicLines('SENTRY_AUTH_TOKEN=hidden')).toThrow(
      /^line 1 of BUSINESS_PUBLIC_ENV is not an EXPO_PUBLIC_ value$/,
    );
  });
});

describe('the workflows', () => {
  const workflow = (name: string) =>
    readFileSync(join(root, '../../.github/workflows', name), 'utf8').replace(/^\s*#.*$/gm, '');

  it.each(['ota.yml', 'ota-fingerprint.yml'])(
    '%s runs by hand, from main, on pinned actions',
    (name) => {
      const text = workflow(name);
      const triggers = /\non:\n([\s\S]*?)\n\S/.exec(text)![1]!;
      expect(triggers.match(/^ {2}\w+/gm)).toEqual(['  workflow_dispatch']);
      expect(text).toContain('if [ "$REF" != "refs/heads/main" ]');
      for (const [, ref] of text.matchAll(/uses: \S+@(\S+)/g))
        expect(ref).toMatch(/^[0-9a-f]{40}$/);
      // No input or ref is pasted into a shell command.
      for (const [, step] of text.matchAll(/run: \|?([\s\S]*?)(?=\n\s*- |\n\n|$)/g))
        expect(step).not.toContain('${{');
    },
  );

  it('gives secrets to the publish job alone, behind an environment, under names of its own', () => {
    const [before, publishJob] = workflow('ota.yml').split('\n  publish:\n') as [string, string];
    expect(before).not.toContain('secrets.');
    expect(workflow('ota-fingerprint.yml')).not.toContain('secrets.');
    expect(publishJob).toMatch(/environment: .*'ota-production' \|\| 'ota-preview'/);
    expect(publishJob).not.toContain('pnpm install');
    const names = [...publishJob.matchAll(/(?:secrets|vars)\.(\w+)/g)].map((m) => m[1]!);
    expect(names).toHaveLength(6);
    expect(names.filter((n) => !n.startsWith('BUSINESS_OTA_'))).toEqual([]);
  });
});
