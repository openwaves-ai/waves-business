/** A PDF or Excel file has other readers than the person who made it, so it never says "You". */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { companyEntryFromRow, exportPersonName } from '@waves/core';
import { describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';

import {
  buildCompanyExport,
  buildCompanyExportWorkbook,
  renderCompanyExportHtml,
  type CompanyExportLabels,
} from '../src/data/companyExport';

const YOU = /\byou\b/i;
const name = exportPersonName(
  { role: 'admin', profile: { display_name: 'You' } },
  { company: 'Acme', locale: 'en-IN', someone: 'Someone' },
);
const labels = new Proxy({} as Record<string, unknown>, {
  get: (_, key) =>
    key === 'employeesOweAll' || key === 'kind' || key === 'category' || key === 'status'
      ? () => 'x'
      : key === 'detail'
        ? () => ''
        : key === 'totalRows'
          ? () => []
          : String(key),
}) as unknown as CompanyExportLabels;
const entry = (kind: string) =>
  companyEntryFromRow({
    id: kind,
    group_id: 'g',
    member_id: 'me',
    entry_kind: kind,
    amount: '10000',
    currency: 'INR',
    occurred_on: '2026-12-05',
    status: 'approved',
  } as never);

describe('people in exported files', () => {
  it.each([
    ['expense', 'The business owes Acme'],
    ['advance', 'Acme owes the business'],
  ])('names the person in the PDF and the Excel file of their own statement (%s)', (kind, side) => {
    const model = buildCompanyExport({
      scope: 'employee',
      memberId: 'me',
      employeeName: name,
      entries: [entry(kind)],
      company: 'Acme',
      currency: 'INR',
      locale: 'en-IN',
      from: '2026-12-01',
      to: '2026-12-31',
      generatedOn: '2026-12-29',
      periodLabel: 'This month',
      labels,
    });
    const pdf = renderCompanyExportHtml(model, 'None');
    const book = buildCompanyExportWorkbook(model);
    const excel = book.SheetNames.map((s) => XLSX.utils.sheet_to_csv(book.Sheets[s]!)).join('\n');
    for (const file of [pdf, excel]) {
      expect(file).toContain(side);
      expect(file).not.toMatch(YOU);
    }
  });

  it('is what every screen that makes a file uses', () => {
    const src = (path: string) => readFileSync(join(__dirname, '../../', path), 'utf8');
    for (const path of [
      'business/src/components/company/CompanyExport.tsx',
      'business/src/components/company/CompanyStatementView.tsx',
      'business/src/components/company/work/DailyWorkView.tsx',
      'business/src/app/group/[id]/company-wages.tsx',
      'business/src/app/group/[id]/company-claim.tsx',
      'business-web/src/app/c/[groupId]/export/page.tsx',
      'business-web/src/app/c/[groupId]/statement/[memberId]/page.tsx',
      'business-web/src/app/c/[groupId]/wages/page.tsx',
      'business-web/src/components/WorkExportPanel.tsx',
    ]) {
      expect(src(path), path).toMatch(/exportPersonName\(/);
      expect(src(path), path).not.toMatch(
        /(employee|employeeName|claimant)(:|=\{)\s*(displayName|memberName|who\b)/,
      );
    }
  });
});
