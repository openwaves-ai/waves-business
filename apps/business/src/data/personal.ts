/**
 * The calendar day the person is looking at, as `YYYY-MM-DD`.
 */

/** A Date as a LOCAL YYYY-MM-DD — the calendar day the person is looking at, not
 *  the UTC one. `toISOString().slice(0,10)` shifts the day for anyone east or
 *  west of UTC (a local-midnight pick in IST reads as the day before), so the
 *  date maths must read the local parts instead. */
export function localIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** Today as a LOCAL YYYY-MM-DD. Call outside render (an effect or a lazy
 *  initialiser); a bare `new Date()` in render trips the React Compiler lint. */
export function todayIso(): string {
  return localIsoDate(new Date());
}
