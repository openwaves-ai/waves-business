/**
 * A receipt photo never reaches an AI service from this app.
 *
 * Voice asks before anything goes to a cloud service (`VoiceConsentSheet`). The
 * receipt calls in `data/api` came along from Waves and have no caller here:
 * photos are only stored and attached. The privacy text and the camera text both
 * say so. Whoever wires one up must first ask for consent the way voice does,
 * change those texts in four languages, and then extend this test.
 */

import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

import { describe, expect, it } from 'vitest';

const SRC = join(__dirname, '../src');
const DEFINED_IN = 'data/api.ts';
const CALLS =
  /\b(scanReceipt(NoGroup|Text)?)\b|['"](receipt-parse|parse-statement|import-screenshot)['"]/;

function files(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return files(path);
    return /\.tsx?$/.test(entry.name) ? [path] : [];
  });
}

describe('receipt photos and AI', () => {
  it('has no code path that sends a receipt to be read', () => {
    const callers = files(SRC)
      .map((path) => ({ path: relative(SRC, path).replaceAll('\\', '/'), path_: path }))
      // The activity list and the translations only name the calls; they never make one.
      .filter(
        ({ path }) =>
          path !== DEFINED_IN && path !== 'lib/netLogCore.ts' && !path.startsWith('i18n/'),
      )
      .filter(({ path_ }) =>
        readFileSync(path_, 'utf8')
          .split('\n')
          .some((line) => !/^\s*(\*|\/\/)/.test(line) && CALLS.test(line)),
      )
      .map(({ path }) => path);
    expect(callers).toEqual([]);
  });
});
