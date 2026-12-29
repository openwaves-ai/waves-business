/**
 * The Excel workbook — a real .xlsx built with SheetJS (pure JS, no native
 * module, so it ships fine over OTA and runs in a unit test unchanged).
 *
 * Five sheets — Summary, Expenses, Settlements, Balances, Members — with money
 * kept as a numeric major-unit value in its own column and the ISO currency
 * code in the adjacent column, so a reader can sum a column and never mix two
 * currencies into one cell (ADR-004). Where a human will read the number, a
 * formatted display column sits beside it.
 *
 * Pure: `buildGroupExportWorkbook` returns a SheetJS workbook, and
 * `workbookToBase64` serialises it. The screen owns the file write + share.
 */

import * as XLSX from 'xlsx';

/** Serialise a workbook to a base64 .xlsx string (for the file write). */
export function workbookToBase64(workbook: XLSX.WorkBook): string {
  return XLSX.write(workbook, { type: 'base64', bookType: 'xlsx' }) as string;
}
