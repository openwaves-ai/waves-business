#!/usr/bin/env node
// Runs in ota.yml's `verify` job, between export and the approval gate. Compares this run's
// "fingerprint source" lines (printed by ota-publish.mjs --prepare in the export job) with the
// export job of the newest earlier run that published the SAME runtime + platform to production.
// Same runtime means same store binary, so the native sources must match exactly. Exits 1 on a diff.
// Env: GH_TOKEN, GITHUB_REPOSITORY, GITHUB_RUN_ID, PLATFORM. Needs `actions: read`.
import { execFileSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

/** "fingerprint source ..." and "fingerprint runtime ..." lines of a job log, timestamps stripped. */
export function parse(log) {
  const lines = log.split('\n').map((l) =>
    l
      .replace(/\x1b\[[0-9;]*m/g, '')
      .replace(/^\S+Z /, '')
      .trim(),
  );
  return {
    runtime: lines.find((l) => l.startsWith('fingerprint runtime '))?.split(' ')[2],
    sources: lines.filter((l) => l.startsWith('fingerprint source ')).sort(),
  };
}

/** The lines only one side has, as a short diff; '' when both are the same. */
export function difference(base, mine) {
  const show = (from, other, sign) =>
    from
      .filter((l) => !other.includes(l))
      .slice(0, 40)
      .map((l) => `${sign} ${l}`);
  return [...show(base, mine, '-'), ...show(mine, base, '+')].join('\n');
}

const gh = (path, ...flags) =>
  execFileSync('gh', ['api', path, ...flags], { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });

function main() {
  const { GITHUB_REPOSITORY: repo, GITHUB_RUN_ID: runId, PLATFORM: platform } = process.env;
  const jobs = (id) => JSON.parse(gh(`repos/${repo}/actions/runs/${id}/jobs?per_page=100`)).jobs;
  // Job logs carry ANSI colour codes; newer gh refuses to print them without this flag.
  const logOf = (job) =>
    gh(`repos/${repo}/actions/jobs/${job.id}/logs`, '--allow-escape-sequences');
  const summary = (md) =>
    process.env.GITHUB_STEP_SUMMARY && appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${md}\n`);

  const own = jobs(runId).find((j) => j.name.startsWith(`export ${platform} (`));
  const mine = parse(logOf(own));
  if (!mine.runtime || !mine.sources.length) {
    console.log('::error::no "fingerprint source" lines in this run\'s export log');
    return 1;
  }
  const what = `${mine.runtime} ${platform}`;
  const runs = JSON.parse(
    gh(`repos/${repo}/actions/workflows/ota.yml/runs?status=success&per_page=40`),
  ).workflow_runs;
  for (const run of runs) {
    if (String(run.id) === runId) continue;
    const done = (name) => (j) => j.name === name && j.conclusion === 'success';
    const all = jobs(run.id);
    const exported = all.find(done(`export ${platform} (production)`));
    if (!exported || !all.some(done(`publish ${platform} to production`))) continue;
    const base = parse(logOf(exported));
    if (base.runtime !== mine.runtime || !base.sources.length) continue;
    const head = `Fingerprint sources ${what} vs last production run ${run.id} (${run.html_url})`;
    const diff = difference(base.sources, mine.sources);
    if (!diff) {
      summary(`${head}: IDENTICAL (${mine.sources.length} sources).`);
      console.log(`${head}: identical`);
      return 0;
    }
    summary(`${head}: DIFFERENT. Do not approve until explained.\n\`\`\`diff\n${diff}\n\`\`\``);
    console.log(`::error::${head}: DIFFERENT\n${diff}`);
    return 1;
  }
  summary(
    `No earlier production run for ${what} to compare with. Compare by hand before approving.`,
  );
  console.log(`::warning::no baseline production run for ${what}`);
  return 0;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) process.exit(main());
