#!/usr/bin/env node
// Writes apps/business/.env for an update: the shared public values, then the lines of the
// repository variable BUSINESS_PUBLIC_ENV. The bundle has to carry the same values as the store
// build, or the update would switch off sign-in with Google, purchases or crash reports.
// Only EXPO_PUBLIC_* lines are accepted: the job that runs this must never see anything private.
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

/** What the store build has and an update without it would take away. See docs/release.md. */
const EXPECTED = [
  'EXPO_PUBLIC_GOOGLE_CLIENT_ID_WEB',
  'EXPO_PUBLIC_GOOGLE_CLIENT_ID_IOS',
  'EXPO_PUBLIC_REVENUECAT_ANDROID_KEY',
  'EXPO_PUBLIC_REVENUECAT_IOS_KEY',
  'EXPO_PUBLIC_SENTRY_DSN',
];

/** The checked lines of the variable; throws on anything that is not a public value. */
export function publicLines(text) {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  lines.forEach((line, i) => {
    // The line itself is not repeated: it may be the secret this refuses.
    if (!/^EXPO_PUBLIC_[A-Z0-9_]+=/.test(line))
      throw new Error(`line ${i + 1} of BUSINESS_PUBLIC_ENV is not an EXPO_PUBLIC_ value`);
  });
  const missing = EXPECTED.filter((name) => !lines.some((l) => l.startsWith(`${name}=`)));
  return { lines, missing };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const { lines, missing } = publicLines(process.env.BUSINESS_PUBLIC_ENV ?? '');
    if (lines.length === 0) throw new Error('BUSINESS_PUBLIC_ENV is not set (see docs/ota.md)');
    for (const name of missing)
      console.log(
        `::warning::${name} is not in BUSINESS_PUBLIC_ENV: right only if the store build has none`,
      );
    const shared = readFileSync(new URL('../public-build-values.txt', import.meta.url), 'utf8');
    writeFileSync(new URL('../.env', import.meta.url), `${shared}\n${lines.join('\n')}\n`);
    console.log(`wrote .env: ${lines.map((l) => l.split('=')[0]).join(', ')}`);
  } catch (error) {
    console.log(`::error::${error.message}`);
    process.exit(1);
  }
}
