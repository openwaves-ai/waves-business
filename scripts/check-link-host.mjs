/**
 * Stops a store build when invite links would not open this app.
 *
 *   node scripts/check-link-host.mjs
 *
 * Reads the host from apps/business/link-host.json and opens the two files iOS and
 * Android read there, and /join. Each must answer 200 at its own address, because
 * neither system follows a redirect, and the files must name this app: a site that
 * serves the Waves files answers 200 too. Steps: docs/release.md, "Switching the link host".
 */

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const PATHS = ['/join', '/join/*', '/g', '/g/*'];

function appleProblem(body, { bundleId, teamId }) {
  const appId = `${teamId}.${bundleId}`;
  const entry = body?.applinks?.details?.find((d) => (d.appIDs ?? [d.appID]).includes(appId));
  if (!entry) return `does not name ${appId}`;
  const open = (entry.components ?? []).filter((c) => !c.exclude).map((c) => c['/']);
  const missing = PATHS.filter((path) => !open.includes(path));
  return missing.length > 0 ? `does not open ${missing.join(', ')} in the app` : null;
}

function androidProblem(body, { androidPackage }) {
  const statement = (Array.isArray(body) ? body : []).find(
    (s) =>
      s?.target?.package_name === androidPackage &&
      s.relation?.includes('delegate_permission/common.handle_all_urls'),
  );
  if (!statement) return `does not name ${androidPackage} (is ANDROID_APP_CERT_SHA256 set there?)`;
  return statement.target.sha256_cert_fingerprints?.length > 0
    ? null
    : `has no certificate for ${androidPackage}`;
}

/** What is wrong, one line each; empty when the host is ready. */
export async function linkHostProblems({ current, intended }, app, get = fetch) {
  if (current !== intended)
    return [`current is ${current}, not ${intended}, in apps/business/link-host.json`];
  const json = (problem) => async (answer) => {
    // A web page that answers 200 for every address is not the file.
    const body = await answer.json().catch(() => null);
    return body === null ? 'is not JSON' : problem(body, app);
  };
  const checks = [
    ['/.well-known/apple-app-site-association', json(appleProblem)],
    ['/.well-known/assetlinks.json', json(androidProblem)],
    ['/join', async () => null],
  ];
  const found = await Promise.all(
    checks.map(async ([path, problemWith]) => {
      const url = `https://${current}${path}`;
      try {
        const answer = await get(url, { redirect: 'manual', signal: AbortSignal.timeout(30_000) });
        if (answer.status !== 200) return `${url} answered ${answer.status}, not 200`;
        const problem = await problemWith(answer);
        return problem && `${url} ${problem}`;
      } catch (error) {
        return `${url} could not be opened: ${error instanceof Error ? error.message : error}`;
      }
    }),
  );
  return found.filter(Boolean);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const read = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
  const { ios, android } = read('../apps/business/app.json').expo;
  const problems = await linkHostProblems(read('../apps/business/link-host.json'), {
    bundleId: ios.bundleIdentifier,
    teamId: ios.appleTeamId,
    androidPackage: android.package,
  });
  for (const problem of problems) console.error(`::error::${problem}`);
  if (problems.length > 0) process.exit(1);
  console.log('Invite links open this app on both platforms.');
}
