/**
 * The PDF template — a self-contained HTML document for `expo-print`.
 *
 * expo-print renders HTML in a system WebView and prints it to a PDF, so unlike
 * the base-14 PDF writer in `@waves/core` this speaks full Unicode: Tamil, Hindi
 * and Arabic descriptions print exactly, and money keeps its real symbol. The
 * document is styled like a financial statement — a branded header, a summary
 * band, then balances / expenses / settlements tables with zebra striping and
 * right-aligned money columns — using print CSS with a system font stack so it
 * needs no network (a strict rule for a WebView print) and looks native on any
 * device.
 *
 * Pure and native-free: it takes a `GroupExportModel` plus the visible labels
 * and returns an HTML string, so it is unit-testable without a device.
 */

/** HTML-escape a dynamic string so a description with `<`, `&` or `"` is safe. */
export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
