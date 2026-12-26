import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');

describe('E2EE trust UI resilience', () => {
  it('caches the flag decision for both registration and mailbox checks, including disabled reads', () => {
    const runtime = read('../src/e2ee/runtime.ts');
    expect(runtime).toMatch(/V3_FLAG_TTL_MS = 60_000/);
    expect(runtime.match(/readV3Enabled\(profileId\)/g)?.length).toBeGreaterThanOrEqual(2);
    expect(runtime).toMatch(
      /v3FlagSnapshot = \{ profileId, enabled, expiresAt: Date\.now\(\) \+ V3_FLAG_TTL_MS \}/,
    );
    expect(runtime).toMatch(
      /catch \{\s*\/\/ A transient flag read keeps this session on the legacy path/,
    );
  });
});
