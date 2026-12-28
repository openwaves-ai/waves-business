import { createRequire } from 'node:module';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

import { test, expect } from '@playwright/test';

import { STRINGS_BY_LANGUAGE } from '../src/i18n';
import { renderCompanyDocHtml } from '../src/lib/company/docPdf';

/**
 * A printed bill must carry Tamil, Hindi and Arabic as real text. Print the same
 * HTML the bill page prints, to a PDF, and read the text back out.
 */
const FIXED = { minimumFractionDigits: 2 };
const SAMPLES = { ta: 'இரவு உணவு', hi: 'रात का खाना', ar: 'عشاء' } as const;

for (const [language, text] of Object.entries(SAMPLES) as [keyof typeof SAMPLES, string][]) {
  test(`bill PDF keeps ${language} text extractable`, async ({ page }) => {
    const html = renderCompanyDocHtml(
      {
        id: 'd1',
        groupId: 'g1',
        docType: 'bill',
        number: 7,
        customerName: text,
        customerPhone: null,
        docDate: '2026-12-07',
        items: [{ description: text, qtyMilli: 1000n, rateMinor: 125050n, amountMinor: 125050n }],
        discountMinor: 0n,
        totalMinor: 125050n,
        currency: 'INR',
        notes: null,
        status: 'unpaid',
        payments: [],
        paidMinor: 0n,
        convertedTo: null,
        convertedFrom: null,
        createdBy: 'm1',
        deleted: false,
        pending: false,
      },
      {
        companyName: 'Example Stores',
        labels: STRINGS_BY_LANGUAGE[language].company.docs,
        formatMoney: (minor) => (Number(minor) / 100).toLocaleString('en-IN', FIXED),
        formatDate: (date) => date,
        locale: `${language}-IN`,
      },
    );
    await page.setContent(html);
    const pdf = await page.pdf({ format: 'A4' });
    // pdfjs-dist is a dependency of the mobile app only, so resolve it from there.
    const fromMobile = createRequire(path.join(__dirname, '../../business/package.json'));
    const pdfjs = (await import(
      pathToFileURL(fromMobile.resolve('pdfjs-dist/legacy/build/pdf.mjs')).href
    )) as typeof import('pdfjs-dist');
    const doc = await pdfjs.getDocument({ data: new Uint8Array(pdf) }).promise;
    const content = await (await doc.getPage(1)).getTextContent();
    const read = content.items
      .map((item) => ('str' in item ? item.str : ''))
      .join(' ')
      .normalize('NFKC');
    expect(read).not.toContain('?');
    // Shaped Arabic extracts as presentation forms in visual order (NFKC maps them back); every letter must survive.
    for (const letter of new Set(text.replace(/\s/g, ''))) expect(read).toContain(letter);
    expect(read).toContain('1,250.50');
  });
}
