/**
 * The dashboard's small sums, kept free of React so they can be tested alone:
 * the month before a month and a whole-percent change.
 */

/** The `YYYY-MM` before a `YYYY-MM`: "2026-01" → "2025-12". */
export function previousMonthPrefix(prefix: string): string {
  const year = Number(prefix.slice(0, 4));
  const month = Number(prefix.slice(5, 7));
  if (!year || !month) return prefix;
  return month === 1 ? `${year - 1}-12` : `${year}-${String(month - 1).padStart(2, '0')}`;
}
