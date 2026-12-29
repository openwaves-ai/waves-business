import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { CompanyEntry } from '@waves/core';

import { Language, stringsFor } from '../src/i18n';
import { moneySide } from '../src/lib/company/statementData';

/** Found on photos of every page (29 December 2026): these hold the fixes in place. */
const read = (p: string) => readFileSync(resolve(__dirname, '../src', p), 'utf8');
const css = read('app/globals.css');
const languages = Object.values(Language);

describe('Home', () => {
  it('takes the tasks it counts and lists from the shared rule, own tasks included', () => {
    const calls = read('components/company/HomeBoard.tsx').match(
      /homeTasks\(tasks, access\.assignees, access\.meId\)/g,
    );
    expect(calls).toHaveLength(2);
  });
});

describe('a statement line says which way the money went, in words', () => {
  const entry = (o: Partial<CompanyEntry>) =>
    ({ kind: 'expense', paidByCompany: false, direction: null, ...o }) as CompanyEntry;
  it('tells money given from money claimed', () => {
    expect(moneySide(entry({}))).toBe('claimed');
    expect(moneySide(entry({ kind: 'allowance' }))).toBe('claimed');
    expect(moneySide(entry({ kind: 'advance' }))).toBe('given');
    expect(moneySide(entry({ kind: 'reimbursement', direction: 'company_to_employee' }))).toBe(
      'given',
    );
    expect(moneySide(entry({ kind: 'wage_payment' }))).toBe('given');
  });
  it('calls neither: cash handed back, a written-off advance, a cost the business paid itself', () => {
    expect(
      moneySide(entry({ kind: 'reimbursement', direction: 'employee_to_company' })),
    ).toBeNull();
    expect(moneySide(entry({ kind: 'advance_writeoff' }))).toBeNull();
    expect(moneySide(entry({ paidByCompany: true }))).toBeNull();
  });
});

describe('texts', () => {
  it.each(languages)('the delete page does not call the first part the second (%s)', (language) => {
    expect(stringsFor(language).privacy.deleteIntro).not.toMatch(
      /second part|दूसरा हिस्सा|இரண்டாவது பகுதி|الجزء الثاني/,
    );
  });
  it('the owner sees "Delete business" over the delete button, not "Leave business"', () => {
    expect(read('app/c/[groupId]/settings/page.tsx')).toContain(
      'title={owner ? s.deleteCompany : s.leaveCompany}',
    );
  });
  it('a site with a budget is not labelled "Budget (optional)"', () => {
    expect(read('app/c/[groupId]/settings/page.tsx')).toContain(
      'hint={budget === null ? s.siteBudget : undefined}',
    );
  });
});

describe('right to left', () => {
  it.each([
    ['app/c/[groupId]/statement/[memberId]/page.tsx', 2],
    ['app/c/[groupId]/files/page.tsx', 1],
    ['app/c/[groupId]/clients/[clientId]/page.tsx', 1],
    ['app/c/[groupId]/vendors/[vendorId]/page.tsx', 1],
  ])('a date after other text keeps its own order in %s', (file, count) => {
    expect(read(file).match(/<bdi>\{(formatDay|date|f\.date)\(/g)).toHaveLength(count);
  });
  it('Arabic letters stay joined: no letter spacing on headings or brand buttons', () => {
    expect(css).toMatch(/\[dir='rtl'\] :is\(h1, h2, \.brand\) \{\s*letter-spacing: normal;/);
    expect(css).toMatch(/\.btn\.brand \{[^}]*letter-spacing: normal;/);
  });
});

describe('spacing', () => {
  it('has one shared rule for blocks that follow each other', () => {
    expect(css.match(/--block-gap: /g)).toHaveLength(1);
  });
  it('the delete confirmation is a boxed field, not a split row without side padding', () => {
    expect(read('app/settings/delete-account/page.tsx')).not.toContain('split-input');
  });
});
