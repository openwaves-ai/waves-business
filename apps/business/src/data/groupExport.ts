/**
 * Per-group export — the pure core (TDR §11, ADR-004).
 *
 * A single group's ledger, assembled entirely from data the caller has already
 * read out of the local mirror, into one plain model that two renderers turn
 * into a file: a professional PDF (an HTML template printed by expo-print) and
 * a real .xlsx workbook (SheetJS). Nothing in this file touches the network, the
 * filesystem, or any native module — that is the whole point. It takes rows and
 * returns strings/objects, so it can be unit-tested on plain Node without a
 * device, and the screen that owns the native I/O stays a thin shell around it.
 *
 * Money stays honest here: amounts are bigint minor units end to end (ADR-003),
 * formatted for display through `@waves/core` (`format`) and, only for the
 * spreadsheet where a cell must be summable, turned into a major-unit Number via
 * `toMajorString`. Currencies never mix in a single total (ADR-004): the summary
 * band totals per currency, each on its own line.
 */

import { minorUnitScale } from '@waves/core';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** A right-to-left locale — only Arabic among the four we ship. */
export function isRtlLocale(locale: string): boolean {
  return /^ar\b/i.test(locale) || locale.toLowerCase().startsWith('ar-');
}

// Re-export minorUnitScale so callers importing from this module have the whole
// money vocabulary in one place; it participates in no logic here.
export { minorUnitScale };
