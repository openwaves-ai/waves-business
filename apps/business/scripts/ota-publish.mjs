#!/usr/bin/env node
/**
 * Publish a Waves Business update to R2, for the `business-ota` edge function.
 *
 *   npx expo export --platform android --output-dir dist
 *   node scripts/ota-publish.mjs --prepare --platform android [--channel production]
 *   node scripts/ota-publish.mjs --platform android [--channel production]
 *                                [--message "..."] [--dry-run]
 *   node scripts/ota-publish.mjs --rollback <folderId> --platform android [--channel ..]
 *
 * To try an update on this computer, with a throwaway key and without Cloudflare, add
 * `--out <folder> --cert <certificate>` to the first two calls: see docs/ota.md.
 *
 * Layout written (read by supabase/functions/business-ota in the Waves repo):
 *   ota/<runtime>/<folder>/...                                     immutable files + metadata.json + expoConfig.json
 *   ota/<runtime>/<channel>/<platform>/<updateId>/manifest.json    the manifest, built and SIGNED here
 *   ota/<runtime>/<channel>/<platform>/<updateId>/manifest.sig
 *   ota/<runtime>/<channel>/<platform>/directive.sig
 *   ota/<runtime>/<channel>/<platform>/latest.json                 the pointer, written LAST (the atomic switch)
 *
 * Env: BUSINESS_OTA_R2_ACCOUNT_ID, BUSINESS_OTA_R2_ACCESS_KEY_ID,
 *      BUSINESS_OTA_R2_SECRET_ACCESS_KEY, BUSINESS_OTA_R2_BUCKET,
 *      BUSINESS_OTA_ASSET_BASE_URL (public https URL of the bucket),
 *      BUSINESS_OTA_PRIVATE_KEY (PEM). The names differ from those of Waves on purpose.
 *      The signing key exists only where this script runs, never in the edge function.
 * It refuses anything that is not Waves Business: see ota-identity.mjs.
 * No dependencies: requests are signed with AWS SigV4 by hand.
 */

import { createHash, createHmac, createSign, randomUUID } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { parseArgs } from 'node:util';

import {
  IDENTITY,
  assertBusinessUpdate,
  assertReadyForPublic,
  businessCertificate,
} from './ota-identity.mjs';
import { verifyPublishedMetadata } from './ota-verify.mjs';

const { values: args } = parseArgs({
  options: {
    platform: { type: 'string', default: 'all' },
    out: { type: 'string' },
    cert: { type: 'string' },
    channel: { type: 'string', default: process.env.OTA_CHANNEL || 'production' },
    dist: { type: 'string', default: 'dist' },
    message: { type: 'string', default: '' },
    rollback: { type: 'string' },
    prepare: { type: 'boolean', default: false },
    'dry-run': { type: 'boolean', default: false },
  },
});
const dryRun = args['dry-run'];
const platforms = args.platform === 'all' ? ['android', 'ios'] : [args.platform];
if (!platforms.every((p) => p === 'android' || p === 'ios'))
  fail(`bad --platform ${args.platform}`);
if (!IDENTITY.channels.includes(args.channel)) fail(`bad --channel ${args.channel}`);
if (args.cert && !args.out) fail('--cert is for a local try with --out only');
if (args.rollback && args.out) fail('--rollback works on the real bucket, not with --out');

function fail(message) {
  console.error(`ota-publish: ${message}`);
  process.exit(1);
}

/** The result of `check`, or the end of this run with its reason. */
function must(check) {
  try {
    return check();
  } catch (error) {
    return fail(error.message);
  }
}

// ───────────────────────────────────────────────────────────── R2 (SigV4) ──

const hex = (data) => createHash('sha256').update(data).digest('hex');
const hmac = (key, data) => createHmac('sha256', key).update(data).digest();

function r2() {
  const need = (name) => process.env[name] || fail(`${name} is not set`);
  const account = need('BUSINESS_OTA_R2_ACCOUNT_ID');
  const bucket = need('BUSINESS_OTA_R2_BUCKET');
  if (bucket !== IDENTITY.bucket)
    fail(`the bucket is ${bucket}, not ${IDENTITY.bucket}, the one of Waves Business`);
  return {
    host: `${account}.r2.cloudflarestorage.com`,
    bucket,
    accessKey: need('BUSINESS_OTA_R2_ACCESS_KEY_ID'),
    secretKey: need('BUSINESS_OTA_R2_SECRET_ACCESS_KEY'),
  };
}

async function request(method, key, body = Buffer.alloc(0), headers = {}) {
  const { host, bucket, accessKey, secretKey } = r2();
  const path = `/${bucket}/${key.split('/').map(encodeURIComponent).join('/')}`;
  const stamp = new Date().toISOString().replace(/[-:]|\.\d{3}/g, '');
  const day = stamp.slice(0, 8);
  const signed = {
    ...headers,
    host,
    'x-amz-content-sha256': hex(body),
    'x-amz-date': stamp,
  };
  // SigV4 wants the header names in byte order, not locale order.
  const names = Object.keys(signed).sort((a, b) => (a < b ? -1 : Number(a > b)));
  const canonical = [
    method,
    path,
    '',
    names.map((n) => `${n}:${String(signed[n]).trim()}\n`).join(''),
    names.join(';'),
    signed['x-amz-content-sha256'],
  ].join('\n');
  const scope = `${day}/auto/s3/aws4_request`;
  const toSign = ['AWS4-HMAC-SHA256', stamp, scope, hex(canonical)].join('\n');
  const signingKey = ['auto', 's3', 'aws4_request'].reduce(
    (k, part) => hmac(k, part),
    hmac(`AWS4${secretKey}`, day),
  );
  const authorization = `AWS4-HMAC-SHA256 Credential=${accessKey}/${scope}, SignedHeaders=${names.join(';')}, Signature=${createHmac('sha256', signingKey).update(toSign).digest('hex')}`;
  const { host: _host, ...sendable } = signed;
  return fetch(`https://${host}${path}`, {
    method,
    headers: { ...sendable, authorization },
    body: method === 'PUT' ? body : undefined,
  });
}

async function put(key, body, contentType, cacheControl) {
  if (args.out) {
    const file = join(args.out, key);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, body);
    return;
  }
  const response = await request('PUT', key, body, {
    'content-type': contentType,
    'cache-control': cacheControl,
  });
  if (!response.ok) fail(`PUT ${key} -> ${response.status} ${await response.text()}`);
}

// ─────────────────────────────────────────────────────── runtime version ──

// `--prepare` (CI build job, no secrets) resolves config + runtime versions into
// <dist>/ota-inputs.json; the publish job then needs no node_modules at all.
const inputsPath = join(args.dist, 'ota-inputs.json');
// npx is a .cmd file on Windows, which only a shell can start. The arguments are all ours.
const npx = (npxArgs, options) =>
  execFileSync('npx', npxArgs, { ...options, shell: process.platform === 'win32' });
let config;
let runtimes;
if (!args.prepare && !args.rollback && existsSync(inputsPath)) {
  const inputs = JSON.parse(readFileSync(inputsPath, 'utf8'));
  ({ config, runtimes } = inputs);
  // Prepared without the native check, or for the other channel: not what was approved.
  if (inputs.local && !args.out) fail('this export was prepared with --out: it is for a local try');
  if (inputs.channel !== args.channel)
    fail(`this export was prepared for ${inputs.channel}, not ${args.channel}`);
} else {
  config = JSON.parse(
    npx(['expo', 'config', '--json', '--type', 'public'], {
      encoding: 'utf8',
      env: { ...process.env, OTA_CHANNEL: args.channel },
      stdio: ['ignore', 'pipe', 'inherit'],
    }),
  );

  /** The same runtime version the installed app computes from app.json. */
  const fingerprintFull = (platform, channel = 'production') => {
    const out = npx(['expo-updates', 'fingerprint:generate', '--platform', platform, '--debug'], {
      encoding: 'utf8',
      // The channel header sits in the Expo config and moves the hash, though the
      // native code is the same on every channel: the guard always uses production.
      env: { ...process.env, OTA_CHANNEL: channel },
      stdio: ['ignore', 'pipe', 'inherit'],
      maxBuffer: 64 * 1024 * 1024, // --debug output is >1 MB
    });
    return JSON.parse(out.slice(out.indexOf('{')));
  };
  // The runtime ("business-1") is guarded by native-fingerprint.json: the native
  // fingerprint recorded on CI for that runtime. If this commit's native side differs,
  // its JS may call native code the installed binary lacks, so refuse: bump
  // runtimeVersion and ship a store build instead. Computed on CI only, because the
  // fingerprint depends on the node_modules layout.
  const guard = JSON.parse(
    readFileSync(new URL('../native-fingerprint.json', import.meta.url), 'utf8'),
  );
  const runtimeFor = (platform) => {
    const rv = config.runtimeVersion;
    // A rollback serves files that passed this check when they were published.
    if (args.rollback) return rv;
    if (args.out) {
      console.log('local try: the native fingerprint is not checked');
      return rv;
    }
    // Always logged, so a failing run can be diffed against a passing one.
    const full = fingerprintFull(platform);
    console.log(`fingerprint runtime ${rv} ${platform}`); // read by ota-compare-sources.mjs
    for (const s of full.sources)
      console.log(`fingerprint source ${s.type} ${s.filePath ?? s.id ?? ''} ${s.hash}`);
    if (guard.runtime !== rv || guard[platform] !== full.hash)
      fail(
        `the native code is not the one recorded for runtime ${rv} (fingerprint ${platform} ` +
          `${full.hash}, recorded ${guard.runtime}/${guard[platform]}). If native code changed: ` +
          `bump runtimeVersion in app.json, ship a store build, and record the new fingerprint ` +
          `in native-fingerprint.json. See docs/ota.md.`,
      );
    return rv;
  };
  runtimes = Object.fromEntries(platforms.map((p) => [p, runtimeFor(p)]));
}
must(() => assertBusinessUpdate({ config, runtimes, platforms, channel: args.channel }));
// Moving back to an earlier update must stay possible, whatever the link host says today.
if (args.channel === 'production' && !args.out && !args.rollback)
  must(() => assertReadyForPublic());
if (args.prepare) {
  writeFileSync(
    inputsPath,
    JSON.stringify({ config, runtimes, channel: args.channel, local: !!args.out }),
  );
  console.log(`wrote ${inputsPath}`);
  process.exit(0);
}

// ──────────────────────────────────────────────────────── manifest + signing ──

const CONTENT_TYPES = {
  js: 'application/javascript',
  json: 'application/json',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
  svg: 'image/svg+xml',
  ttf: 'font/ttf',
  otf: 'font/otf',
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  m4a: 'audio/mp4',
  mp4: 'video/mp4',
  pdf: 'application/pdf',
};

// Both are publisher-side only: the edge function holds no key and builds no
// manifest, so bucket write access alone cannot get code signed.
const privateKey = (process.env.BUSINESS_OTA_PRIVATE_KEY ?? '').replace(/\\n/g, '\n');
const assetBase = (process.env.BUSINESS_OTA_ASSET_BASE_URL ?? '').replace(/\/+$/, '');
if (!dryRun) {
  if (!privateKey.includes('PRIVATE KEY')) fail('BUSINESS_OTA_PRIVATE_KEY is not set (PEM)');
  if (
    !(args.out ? /^http:\/\/(localhost|127\.0\.0\.1|10\.0\.2\.2):\d+$/ : /^https:\/\//).test(
      assetBase,
    )
  )
    fail(
      args.out
        ? 'BUSINESS_OTA_ASSET_BASE_URL must be an address on this computer, like http://localhost:54390'
        : 'BUSINESS_OTA_ASSET_BASE_URL must be the https URL of the bucket',
    );
}
// A key that is not the pair of the certificate in the app signs updates every phone refuses.
const certificate = must(() =>
  businessCertificate(
    args.cert ?? new URL('../certs/certificate.pem', import.meta.url),
    privateKey,
  ),
);
const sign = (text) =>
  privateKey ? createSign('RSA-SHA256').update(text).sign(privateKey, 'base64') : 'DRY-RUN';

const NO_UPDATE_DIRECTIVE = '{"type":"noUpdateAvailable"}'; // must match the handler
const dirOf = (platform) => `ota/${runtimes[platform]}/${args.channel}/${platform}`;
const assetUrl = (platform, folder, path) =>
  `${assetBase || 'https://assets.example'}/${`ota/${runtimes[platform]}/${folder}/${path}`
    .split('/')
    .map(encodeURIComponent)
    .join('/')}`;

/** The exact manifest text devices will receive; the signature covers these bytes. */
function manifestText({ platform, folder, files, hashes, updateId, createdAt }) {
  const asset = (path, contentType, ext) => {
    if (!hashes[path]) fail(`no hash for ${path}`);
    return {
      hash: hashes[path],
      key: path.split('/').pop(),
      contentType,
      ...(ext ? { fileExtension: `.${ext}` } : {}),
      url: assetUrl(platform, folder, path),
    };
  };
  return JSON.stringify({
    id: updateId,
    createdAt,
    runtimeVersion: runtimes[platform],
    launchAsset: asset(files.bundle, 'application/javascript'),
    assets: files.assets.map((a) =>
      asset(a.path, CONTENT_TYPES[a.ext] ?? 'application/octet-stream', a.ext),
    ),
    metadata: { 'expo-channel-name': args.channel },
    extra: { expoClient: config },
  });
}

/** Sign + upload one platform's manifest; returns the pointer write to do LAST. */
async function stageManifest(input) {
  const { platform, updateId } = input;
  const text = manifestText(input);
  const dir = dirOf(platform);
  if (dryRun) {
    console.log(`  PUT ${dir}/${updateId}/manifest.json + manifest.sig (signed here)`);
    console.log(`  PUT ${dir}/directive.sig`);
  } else {
    const immutable = 'public, max-age=31536000, immutable';
    await put(`${dir}/${updateId}/manifest.json`, Buffer.from(text), 'application/json', immutable);
    await put(`${dir}/${updateId}/manifest.sig`, Buffer.from(sign(text)), 'text/plain', immutable);
    await put(
      `${dir}/directive.sig`,
      Buffer.from(sign(NO_UPDATE_DIRECTIVE)),
      'text/plain',
      'no-store',
    );
  }
  return async () => {
    const pointer = {
      updateId,
      folder: input.folder,
      createdAt: input.createdAt,
      message: args.message,
    };
    if (dryRun) return console.log(`  PUT ${dir}/latest.json  (last)`);
    await put(
      `${dir}/latest.json`,
      Buffer.from(JSON.stringify(pointer)),
      'application/json',
      'no-store',
    );
  };
}

// ───────────────────────────────────────────────────────────── rollback ──

if (args.rollback) {
  const folder = args.rollback;
  if (!/^[A-Za-z0-9._+-]{1,128}$/.test(folder)) fail(`bad folder id ${folder}`);
  if (dryRun) {
    for (const p of platforms) console.log(`[dry-run] ${dirOf(p)}/latest.json -> ${folder}`);
    process.exit(0);
  }
  // Check every target platform before moving any pointer.
  const staged = [];
  for (const p of platforms) {
    const found = await request('GET', `ota/${runtimes[p]}/${folder}/metadata.json`);
    if (!found.ok)
      fail(`no published update ${folder} for runtime ${runtimes[p]} (${found.status})`);
    // metadata.json is only trusted if we signed it at publish time: a rollback
    // must not sign hashes someone with bucket write access slipped in.
    const metadataText = await found.text();
    const sigResponse = await request('GET', `ota/${runtimes[p]}/${folder}/metadata.sig`);
    let published;
    try {
      published = verifyPublishedMetadata({
        text: metadataText,
        signature: sigResponse.ok ? await sigResponse.text() : '',
        publicKey: certificate.publicKey,
        runtime: runtimes[p],
        channel: args.channel,
        platform: p,
        folder,
      });
    } catch (error) {
      fail(`cannot roll back to ${folder} for ${p}/${args.channel}: ${error.message}`);
    }
    const files = published.fileMetadata[p];
    // Same files, new update id and date: to a device it is a newer update.
    staged.push(
      await stageManifest({
        platform: p,
        folder,
        files,
        hashes: published.hashes,
        updateId: randomUUID(),
        createdAt: new Date().toISOString(),
      }),
    );
  }
  for (const writePointer of staged) await writePointer();
  console.log(`rolled back to ${folder}`);
  process.exit(0);
}

// ───────────────────────────────────────────────────────────── publish ──

const metadataPath = join(args.dist, 'metadata.json');
if (!existsSync(metadataPath)) fail(`${metadataPath} not found — run \`npx expo export\` first`);
const metadataRaw = readFileSync(metadataPath);
const metadata = JSON.parse(metadataRaw);
// An export made on Windows names its assets `assets\<hash>`. The last part of the path becomes the
// file name on the phone, and expo-updates refuses the whole update when it holds a backslash (and
// calls that a code signing failure).
for (const files of Object.values(metadata.fileMetadata ?? {})) {
  if (files.bundle) files.bundle = files.bundle.replaceAll('\\', '/');
  for (const asset of files.assets ?? []) asset.path = asset.path.replaceAll('\\', '/');
}
const configRaw = Buffer.from(JSON.stringify(config));

// The folder id is the content hash shaped as a UUID, so re-publishing the same
// build reuses its files; the id a device sees is minted fresh per publish.
// The platform selection is part of it: a folder holds hashes for only the
// platforms published into it.
const digest = createHash('sha256')
  .update(metadataRaw)
  .update(configRaw)
  .update(platforms.join())
  .update(args.channel) // metadata.json is signed per channel, so folders are too
  .digest();
digest[6] = (digest[6] & 0x0f) | 0x40;
digest[8] = (digest[8] & 0x3f) | 0x80;
const folder = [0, 4, 6, 8, 10]
  .map((start, i, a) => digest.subarray(start, a[i + 1] ?? 16).toString('hex'))
  .join('-');

const uploads = new Map(); // key -> { body, contentType }
const hashes = {}; // per runtime: path -> base64url sha256
for (const platform of platforms) {
  const files = metadata.fileMetadata?.[platform];
  if (!files?.bundle) fail(`${metadataPath} has no ${platform} bundle`);
  const root = `ota/${runtimes[platform]}/${folder}`;
  const bag = (hashes[runtimes[platform]] ??= {});
  // Exported assets have extensionless paths; the declared `ext` names the type.
  const typed = [
    { path: files.bundle, ext: 'js' },
    ...files.assets.map((a) => ({ path: a.path, ext: a.ext })),
  ];
  for (const { path, ext } of typed) {
    const file = join(args.dist, path);
    if (!existsSync(file)) fail(`missing exported file ${file}`);
    const body = readFileSync(file);
    bag[path] = createHash('sha256').update(body).digest('base64url');
    uploads.set(`${root}/${path}`, {
      body,
      contentType: CONTENT_TYPES[ext] ?? 'application/octet-stream',
    });
  }
}
const createdAt = new Date().toISOString();
for (const rt of new Set(Object.values(runtimes))) {
  const root = `ota/${rt}/${folder}`;
  const augmented = Buffer.from(
    JSON.stringify({
      ...metadata,
      hashes: hashes[rt],
      createdAt,
      otaBinding: { runtimeVersion: rt, channel: args.channel, platforms, folder },
    }),
  );
  uploads.set(`${root}/metadata.json`, { body: augmented, contentType: 'application/json' });
  // Lets a later rollback prove these hashes are ours (see --rollback).
  uploads.set(`${root}/metadata.sig`, {
    body: Buffer.from(sign(augmented.toString())),
    contentType: 'text/plain',
  });
  uploads.set(`${root}/expoConfig.json`, { body: configRaw, contentType: 'application/json' });
}

console.log(
  `${dryRun ? '[dry-run] ' : ''}folder ${folder}  channel ${args.channel}  ` +
    platforms.map((p) => `${p}@${runtimes[p]}`).join(' ') +
    `  ${uploads.size} objects`,
);
if (dryRun) for (const key of uploads.keys()) console.log(`  PUT ${key}`);

// Order: immutable files, then signed manifests, then the pointers last: a
// device never sees a pointer whose manifest, signature or files are missing.
if (!dryRun) {
  const entries = [...uploads.entries()];
  for (let i = 0; i < entries.length; i += 8) {
    await Promise.all(
      entries
        .slice(i, i + 8)
        .map(([key, { body, contentType }]) =>
          put(key, body, contentType, 'public, max-age=31536000, immutable'),
        ),
    );
  }
}
const pointers = [];
for (const platform of platforms) {
  pointers.push(
    await stageManifest({
      platform,
      folder,
      files: metadata.fileMetadata[platform],
      hashes: hashes[runtimes[platform]],
      updateId: randomUUID(),
      createdAt,
    }),
  );
}
// The address in the manifests must be the public one of this bucket, or no phone can
// fetch the files. Seen before the pointers move, while nothing has changed for anybody.
if (!dryRun && !args.out) {
  const [platform] = platforms;
  const { bundle } = metadata.fileMetadata[platform];
  const seen = await fetch(assetUrl(platform, folder, bundle)).catch(() => null);
  const bytes = seen?.ok ? Buffer.from(await seen.arrayBuffer()) : Buffer.alloc(0);
  if (createHash('sha256').update(bytes).digest('base64url') !== hashes[runtimes[platform]][bundle])
    fail(`${assetBase} does not serve the files just uploaded; no phone was given this update`);
}
for (const writePointer of pointers) await writePointer();
if (args.out) console.log(`written to ${args.out}`);
else if (!dryRun)
  console.log(`published ${folder} — roll back to a previous one with --rollback <folder>`);
