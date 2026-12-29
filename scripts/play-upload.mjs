#!/usr/bin/env node
// Upload the Waves Business AAB to Google Play (Developer API edit).
// usage: GOOGLE_SERVICE_ACCOUNT_KEY='<json>' node scripts/play-upload.mjs \
//   --aab app.aab --version 0.1.0 --notes notes.txt [--track internal] [--status draft|completed] [--dry-run]
// --dry-run validates the edit, then deletes it, so nothing is published.
// Until the app is first published Play accepts only --status draft, and the very
// first bundle has to be uploaded by hand in the console. See docs/release.md.
// Local use without the env var: GOOGLE_SERVICE_ACCOUNT_FILE=/path/to/key.json
import { readFileSync } from 'node:fs';
import { createSign } from 'node:crypto';
import { parseArgs } from 'node:util';

const { values: a } = parseArgs({
  options: {
    aab: { type: 'string' },
    version: { type: 'string' },
    notes: { type: 'string' },
    track: { type: 'string', default: 'internal' },
    status: { type: 'string', default: 'draft' },
    'dry-run': { type: 'boolean', default: false },
  },
});
for (const k of ['aab', 'version', 'notes']) if (!a[k]) throw new Error(`missing --${k}`);
if (!['completed', 'draft'].includes(a.status))
  throw new Error('--status must be completed or draft');

const PKG = 'app.waves.business';
const sa = JSON.parse(
  process.env.GOOGLE_SERVICE_ACCOUNT_KEY ||
    readFileSync(process.env.GOOGLE_SERVICE_ACCOUNT_FILE ?? '', 'utf8'),
);
const API = `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${PKG}`;
const UPLOAD = `https://androidpublisher.googleapis.com/upload/androidpublisher/v3/applications/${PKG}`;

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
async function token() {
  const now = Math.floor(Date.now() / 1000);
  const unsigned = `${b64({ alg: 'RS256', typ: 'JWT' })}.${b64({
    iss: sa.client_email,
    scope: 'https://www.googleapis.com/auth/androidpublisher',
    aud: 'https://oauth2.googleapis.com/token',
    iat: now,
    exp: now + 3600,
  })}`;
  const sig = createSign('RSA-SHA256').update(unsigned).sign(sa.private_key).toString('base64url');
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: `${unsigned}.${sig}`,
    }),
  });
  if (!r.ok) throw new Error(`token ${r.status}`);
  return (await r.json()).access_token;
}

const auth = { authorization: `Bearer ${await token()}` };
async function call(method, url, body, headers = {}) {
  for (let attempt = 1; attempt <= 4; attempt++) {
    try {
      const r = await fetch(url, { method, headers: { ...auth, ...headers }, body });
      const text = await r.text();
      if (!r.ok)
        throw new Error(`${method} ${url.replace(/\?.*/, '')} ${r.status}: ${text.slice(0, 400)}`);
      return text ? JSON.parse(text) : {};
    } catch (e) {
      // Big uploads get reset now and then: retry network errors only.
      if (attempt === 4 || !/ECONNRESET|fetch failed|socket/i.test(String(e.cause ?? e))) throw e;
      console.log(`retry ${attempt} after: ${String(e.cause ?? e).slice(0, 80)}`);
    }
  }
}

const notes = readFileSync(a.notes, 'utf8').trim();
if (!notes || notes.length > 500)
  throw new Error('release notes must be 1-500 characters (Play limit)');
const releaseNotes = ['en-US', 'en-GB'].map((language) => ({ language, text: notes }));

const edit = await call('POST', `${API}/edits`, '{}', { 'content-type': 'application/json' });
console.log('edit', edit.id);
try {
  const bundle = await call(
    'POST',
    `${UPLOAD}/edits/${edit.id}/bundles?uploadType=media`,
    readFileSync(a.aab),
    {
      'content-type': 'application/octet-stream',
    },
  );
  const vc = bundle.versionCode;
  console.log('bundle', vc);

  const res = await call(
    'PUT',
    `${API}/edits/${edit.id}/tracks/${encodeURIComponent(a.track)}`,
    JSON.stringify({
      track: a.track,
      releases: [
        {
          name: `${a.version} (${vc})`,
          versionCodes: [String(vc)],
          status: a.status,
          releaseNotes,
        },
      ],
    }),
    { 'content-type': 'application/json' },
  );
  console.log(
    a.track,
    'now:',
    res.releases.map((r) => `[${r.versionCodes}] ${r.status}`).join(' | '),
  );

  if (a['dry-run']) {
    await call('POST', `${API}/edits/${edit.id}:validate`);
    await call('DELETE', `${API}/edits/${edit.id}`);
    console.log('dry run OK: edit validated and deleted, nothing published');
  } else {
    const done = await call('POST', `${API}/edits/${edit.id}:commit`);
    console.log('committed edit', done.id);
  }
} catch (e) {
  await call('DELETE', `${API}/edits/${edit.id}`).catch(() => {});
  throw e;
}
