import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { pdfFileName } from '@/lib/pdfFileName';

describe('pdfFileName', () => {
  it('names the file after the title', () => {
    expect(pdfFileName('Receipt #R-4')).toBe('Receipt R-4.pdf');
  });
  it('drops path and reserved characters', () => {
    expect(pdfFileName('Statement a/b: c?')).toBe('Statement a b c.pdf');
  });
  it('keeps non-Latin titles', () => {
    expect(pdfFileName('ரசீது R-4')).toBe('ரசீது R-4.pdf');
  });
  it('never returns an empty name', () => {
    expect(pdfFileName(' / ')).toBe('document.pdf');
  });
});

it('keeps no backslash from a typed name', () => {
  expect(pdfFileName('Bill BILL-0001 A\\B Traders')).toBe('Bill BILL-0001 A B Traders.pdf');
});

it('is never the random name of the printer: every file printed to share gets its own', () => {
  const printing = readdirSync('src', { recursive: true, encoding: 'utf8' })
    .filter((f) => /\.tsx?$/.test(f) && !/lib[\\/]print\.ts$/.test(f))
    .map((f) => [f, readFileSync(join('src', f), 'utf8')] as const)
    .filter(([, text]) => text.includes('printHtmlToFile('));
  expect(printing.length).toBeGreaterThan(3);
  for (const [f, text] of printing)
    expect(text, f).toMatch(/renamePrintedPdf\(|(pdf|payslip)FileName\(/);
});
