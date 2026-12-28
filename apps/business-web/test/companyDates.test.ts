import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { formatDay, formatMoment } from '../src/lib/company/dates';

const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? files(p) : /\.tsx?$/.test(f) ? [p] : [];
  });

describe('company dates', () => {
  it('write the month in words, never 12/3/2026', () => {
    for (const locale of ['en-US', 'en-IN']) {
      expect(formatDay('2026-12-03', locale)).toMatch(/Dec/);
      expect(formatDay('2026-12-03', locale)).toMatch(/\b3\b|\b03\b/);
      expect(formatMoment('2026-12-03T10:05:00Z', locale)).toMatch(/Dec/);
    }
  });

  it('no page formats a date without saying how, or in the browser language', () => {
    const bad = files(join(__dirname, '..', 'src')).flatMap((p) =>
      readFileSync(p, 'utf8')
        .split('\n')
        .filter((l) =>
          /toLocaleDateString\((\w*)\)|new Date\([^;]*\)\.toLocaleString\((\w*)\)|toLocaleDateString\(undefined/.test(
            l,
          ),
        )
        .map((l) => `${p}: ${l.trim()}`),
    );
    expect(bad).toEqual([]);
  });
});
