/**
 * Stops a store build when the app would link to a missing policy or deletion page.
 *
 *   node scripts/check-legal-pages.mjs
 *
 * Reads the addresses from apps/business/link-host.json and opens each one in every
 * language the app speaks. A page passes when it answers 200 at its own address and
 * names Waves Business. Steps: docs/release.md, "The policy and deletion pages".
 */

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const LANGUAGES = ['en', 'hi', 'ta', 'ar'];

/** What is wrong, one line each; empty when the pages are ready. */
export async function legalPageProblems(legal, site, get = fetch) {
  if (!legal.published) return ['legal.published is false in apps/business/link-host.json'];
  const urls = [legal.privacy, legal.deletion].flatMap((page) =>
    LANGUAGES.map((language) => `${site}/${language}/${page}`),
  );
  const found = await Promise.all(
    urls.map(async (url) => {
      try {
        // A redirect could land on the Waves page or the home page and still say 200.
        const answer = await get(url, { redirect: 'manual', signal: AbortSignal.timeout(30_000) });
        if (answer.status !== 200) return `${url} answered ${answer.status}, not 200`;
        return (await answer.text()).includes('Waves Business')
          ? null
          : `${url} does not name Waves Business`;
      } catch (error) {
        return `${url} could not be opened: ${error instanceof Error ? error.message : error}`;
      }
    }),
  );
  return found.filter(Boolean);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const setting = new URL('../apps/business/link-host.json', import.meta.url);
  const { legal } = JSON.parse(readFileSync(setting, 'utf8'));
  const site = new URL(process.env.EXPO_PUBLIC_SITE_URL || 'https://openwaves.ai').origin;
  const problems = await legalPageProblems(legal, site);
  for (const problem of problems) console.error(`::error::${problem}`);
  if (problems.length > 0) process.exit(1);
  console.log('The policy and deletion pages are live in every language.');
}
