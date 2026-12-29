/**
 * A Save/Delete whose mutation fails must say so: a button that fails in silence
 * makes the person think it saved. Each call below once passed no error handler;
 * the source is small enough to pin that without mounting the native screens.
 */

import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

const read = (path: string): string => readFileSync(join(process.cwd(), 'src', path), 'utf8');

describe('failed saves are said out loud', () => {
  it('components/company/CompanyEntryPhotos.tsx', () => {
    expect(read('components/company/CompanyEntryPhotos.tsx')).toContain("'company.photo.remove'");
  });

  it('agent-access and role toggles toast on failure', () => {
    expect(
      read('components/company/AgentAccessSection.tsx').match(/onError: \(\) => toast/g),
    ).toHaveLength(2);
    expect(read('components/company/CompanyTeamCard.tsx')).toContain('{ onError }');
  });
});
