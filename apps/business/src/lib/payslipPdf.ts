import {
  renderPayslipHtml,
  type PayslipData,
  type PayslipLabels,
  type PrintFormat,
} from '@waves/core';

import { pdfFileName } from '@/lib/pdfFileName';

export { renderPayslipHtml, type PayslipData, type PayslipLabels };

/** The shared payslip's file name: title, person and the period's first day. */
export function payslipFileName(title: string, employeeName: string, periodStart: string): string {
  return pdfFileName(`${title} ${employeeName} ${periodStart}`);
}

export async function sharePayslipPdf(
  data: PayslipData,
  labels: PayslipLabels,
  fmt: PrintFormat,
): Promise<boolean> {
  const [{ printAvailable, printHtmlToFile }, FileSystem, Sharing] = await Promise.all([
    import('@/lib/print'),
    import('expo-file-system'),
    import('expo-sharing'),
  ]);
  if (!printAvailable()) return false;
  const printed = await printHtmlToFile(renderPayslipHtml(data, labels, fmt));
  if (!printed) return false;
  // The printer names its file with a random id, which is what the employee would
  // receive. Name it for the person and period instead ("Payslip A Staff 2026-12-01.pdf").
  let file = new FileSystem.File(printed);
  try {
    const named = new FileSystem.File(
      FileSystem.Paths.cache,
      payslipFileName(labels.title, data.employeeName, data.periodStart),
    );
    if (named.exists) named.delete();
    file.move(named);
    file = named;
  } catch {
    // Keep the printer's name rather than fail the share.
  }
  const uri = file.uri;
  try {
    if (!(await Sharing.isAvailableAsync())) return false;
    await Sharing.shareAsync(uri, {
      mimeType: 'application/pdf',
      UTI: 'com.adobe.pdf',
      dialogTitle: labels.title,
    });
    return true;
  } finally {
    try {
      if (file.exists) file.delete();
    } catch {
      /* Best-effort cleanup. */
    }
  }
}
