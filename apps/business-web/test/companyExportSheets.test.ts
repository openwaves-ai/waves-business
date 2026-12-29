import { companyEntryFromRow, ledgerWords } from '@waves/core';
import { describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';

import { STRINGS_BY_LANGUAGE } from '@/i18n';
import { buildCompanyExport, companyExportSheets } from '@/lib/company/export';
import { companyExportLabels } from '@/lib/company/exportLabels';

describe.each(['en', 'hi', 'ta', 'ar'] as const)('the web Excel summary (%s)', (language) => {
  const e = STRINGS_BY_LANGUAGE[language].company.docs.export;
  const model = buildCompanyExport({
    scope: 'admin',
    names: new Map([['m', 'Meena']]),
    ledger: [],
    entries: [
      companyEntryFromRow({
        id: 'e',
        group_id: 'g',
        member_id: 'm',
        entry_kind: 'wage_payment',
        amount: '65050',
        currency: 'INR',
        occurred_on: '2026-12-29',
        status: 'approved',
      } as never),
    ],
    company: 'Lead Builders',
    currency: 'INR',
    locale: `${language}-IN`,
    from: '2026-12-01',
    to: '2026-12-31',
    generatedOn: '2026-12-29',
    periodLabel: e.periodMonth,
    labels: companyExportLabels(e, (key) => key, `${language}-IN`),
  });

  it('can be built: the workbook refuses two sheets of one name', () => {
    const book = XLSX.utils.book_new();
    for (const sheet of companyExportSheets(model))
      XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet(sheet.rows), sheet.name);
    expect(book.SheetNames).toContain(ledgerWords(language).totals);
    expect(book.SheetNames).toContain(e.entries);
  });

  it('ends the totals with what was paid to staff and vendors', () => {
    const totals = model.sections.find((s) => s.heading === ledgerWords(language).totals)!;
    expect(totals.rows.at(-1)!.map((c) => c.exact ?? c.text)).toEqual([
      ledgerWords(language).paidOut,
      '650.50',
    ]);
  });

  it('says the business paid the wages', () => {
    const entries = model.sections.find((s) => s.heading === e.entries)!;
    expect(entries.rows[0]!.slice(1, 3).map((c) => c.text)).toEqual(['Meena', e.companyPayer]);
  });
});
