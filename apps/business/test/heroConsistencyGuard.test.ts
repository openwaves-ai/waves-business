import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// Owner: one hero everywhere (the Home look). No duplicate headline total beside the two-column
// stats, a standard divider between stats and actions, one icon size, no solid-blue hero card.
const read = (p: string): string => readFileSync(join(__dirname, '../src', p), 'utf8');

describe('one hero style', () => {
  it('no solid-blue hero card: SummaryCard is the surface hero look', () => {
    const src = read('components/standard/SummaryCard.tsx');
    expect(src).not.toMatch(/LinearGradient|#0A66C2|#0A4FA8|fixedWhite/);
    expect(src).toContain('StandardCard');
  });

  it('company home sections use the one section gap', () => {
    for (const f of [
      'components/company/dashboard/CompanyDashboardScreen.tsx',
      'components/company/dashboard/OverviewGrid.tsx',
      'components/company/dashboard/OverviewTaskBoard.tsx',
      'components/company/dashboard/OwnerDashboard.tsx',
    ]) {
      expect(read(f), f).toContain('SECTION_GAP');
    }
    expect(read('components/company/dashboard/OwnerDashboard.tsx')).not.toMatch(/gap: 12/);
  });
});
