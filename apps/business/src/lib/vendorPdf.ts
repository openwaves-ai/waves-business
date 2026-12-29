import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { pdfFileName } from '@/lib/pdfFileName';
import { printAvailable, printHtmlToFile } from '@/lib/print';

/** The pages are shared with the web (`@waves/core`). */
export { renderOrderHtml, renderReceiptHtml, renderStatementHtml } from '@waves/core';

/** Render and open the share sheet. False when printing/sharing is unavailable. */
export async function shareHtmlAsPdf(html: string, title: string): Promise<boolean> {
  if (!printAvailable()) return false;
  const printed = await printHtmlToFile(html);
  if (!printed) return false;
  // The printer names its file with a random id; the share sheet and the saved file
  // would read "3347672e-….pdf". Give it the document's own title instead.
  let file = new FileSystem.File(printed);
  try {
    const named = new FileSystem.File(FileSystem.Paths.cache, pdfFileName(title));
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
      dialogTitle: title,
    });
    return true;
  } finally {
    try {
      if (file.exists) file.delete();
    } catch {
      /* Best-effort privacy cleanup. */
    }
  }
}
