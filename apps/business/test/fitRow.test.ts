import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { buttonsPerRow, sideFits, tileLabelSize } from '../src/lib/fitRow';
import { textRoom, wordWidth } from '../src/lib/textRoom';

const read = (p: string) => readFileSync(join(process.cwd(), 'src', p), 'utf8');

describe('textRoom', () => {
  it('asks for the longest word whole, and for no more than 100 dp otherwise', () => {
    expect(textRoom(['Ravi'])).toBeLessThan(60);
    expect(textRoom(['A name made of many short words'])).toBe(100);
    expect(textRoom(['Venkatasubramanian'])).toBeGreaterThan(150);
    expect(textRoom(['', null, undefined])).toBe(0);
  });

  it('counts a Tamil letter as wide and its marks above as nothing', () => {
    expect(wordWidth('கக', 10)).toBeGreaterThan(wordWidth('ab', 10));
    expect(wordWidth('க்', 10)).toBe(wordWidth('க', 10));
  });
});

describe('sideFits', () => {
  // The tablet at 360 dp: 255 dp for name and control, the Tamil control about 200.
  it('puts the Tamil attendance control under the name, and keeps the English one beside it', () => {
    expect(sideFits({ row: 255, side: 200, gap: 10, room: 100 })).toBe(false);
    expect(sideFits({ row: 255, side: 143, gap: 10, room: 100 })).toBe(true);
  });

  it('needs more room when the phone has larger text', () => {
    expect(sideFits({ row: 255, side: 143, gap: 10, room: 100, fontScale: 1.3 })).toBe(false);
  });

  it('stays beside until both widths are measured', () => {
    expect(sideFits({ row: 0, side: 200, gap: 10, room: 100 })).toBe(true);
    expect(sideFits({ row: 255, side: 0, gap: 10, room: 100 })).toBe(true);
  });
});

describe('buttonsPerRow', () => {
  it('stacks two buttons when one label is wider than its half', () => {
    expect(buttonsPerRow(297, [180, 150], 8)).toBe(1);
    expect(buttonsPerRow(297, [120, 130], 8)).toBe(2);
  });

  it('tries pairs before one a row', () => {
    expect(buttonsPerRow(297, [100, 120, 110, 90], 8)).toBe(2);
    expect(buttonsPerRow(297, [60, 60, 60], 8)).toBe(3);
  });

  it('gives the same answer from the widths a stacked row reports', () => {
    // Beside: a label is cut at its share (share 144.5, so 160 at most). Stacked: 220 whole.
    expect(buttonsPerRow(297, [160, 120], 8)).toBe(1);
    expect(buttonsPerRow(297, [220, 120], 8)).toBe(1);
  });

  it('shows all in one row until everything is measured', () => {
    expect(buttonsPerRow(0, [0, 0], 8)).toBe(2);
    expect(buttonsPerRow(297, [], 8)).toBe(1);
  });
});

describe('tileLabelSize', () => {
  it('shrinks a word that almost fits, and leaves the rest alone', () => {
    const size = tileLabelSize('Departments', 68, 11.5);
    expect(size).toBeLessThan(11.5);
    expect(size).toBeGreaterThanOrEqual(11.5 * 0.8);
    expect(tileLabelSize('Clients', 68, 11.5)).toBe(11.5);
    // No size would save this one, so it is not made small for nothing.
    expect(tileLabelSize('வாடிக்கையாளர்கள்', 68, 11.5)).toBe(11.5);
  });
});

describe('rows of a name and a chip use the measuring row', () => {
  it.each([
    'components/company/work/AttendanceRow.tsx',
    'components/company/dashboard/OverviewTaskBoard.tsx',
    'components/company/clients/ClientDetail.tsx',
    'components/company/clients/InquiryDetail.tsx',
    'components/company/UpcomingTimeOff.tsx',
    'components/company/bar/CompanyPeople.tsx',
    'components/company/work/WorkTaskSections.tsx',
    'components/standard/ListItem.tsx',
    'components/standard/parts.tsx',
    'app/group/[id]/company-bill.tsx',
    'app/group/[id]/company-client-add.tsx',
    'app/group/[id]/company-entry-view.tsx',
    'app/group/[id]/company-vendor-order-detail.tsx',
    'app/group/[id]/company-vendor-receipt.tsx',
  ])('%s', (path) => {
    expect(read(path)).toContain('<FitRow');
  });

  it('attendance no longer leaves it to the wrapping of the layout engine', () => {
    expect(read('components/company/work/AttendanceRow.tsx')).not.toContain('flexWrap');
  });

  it('the next step buttons of a bill are measured', () => {
    expect(read('app/group/[id]/company-bill.tsx')).toContain('<FitButtons');
  });
});
