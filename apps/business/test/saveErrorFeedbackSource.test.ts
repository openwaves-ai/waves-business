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
  it.each([
    ['components/TagEditorSheet.tsx', 'onSuccess: onClose,\n          onError'],
    ['components/company/CompanyEntryPhotos.tsx', "'company.photo.remove'"],
    ['app/settings/packs.tsx', "'packs.request'"],
    ['data/personalDates.ts', 'onSuccess: onDone, onError'],
  ])('%s', (file, needle) => {
    expect(read(file)).toContain(needle);
  });

  it('agent-access and role toggles toast on failure', () => {
    expect(
      read('components/company/AgentAccessSection.tsx').match(/onError: \(\) => toast/g),
    ).toHaveLength(2);
    expect(read('components/company/CompanyTeamCard.tsx')).toContain('{ onError }');
  });
});
