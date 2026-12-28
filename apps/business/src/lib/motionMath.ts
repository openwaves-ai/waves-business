/** Standard ease-out cubic: fast off the mark, settling gently onto the value. */
export function easeOutCubic(t: number): number {
  const remaining = 1 - Math.min(1, Math.max(0, t));
  return 1 - remaining * remaining * remaining;
}

/** Interpolate between two bigints at progress `p` in [0, 1], rounded to the unit. */
export function lerpBig(from: bigint, to: bigint, p: number): bigint {
  if (p >= 1) return to;
  if (p <= 0) return from;
  return from + BigInt(Math.round(Number(to - from) * p));
}

/**
 * One frame of a rolling figure: eased progress `p` from `from` to `to`, stepped in
 * whole `unit`s (a currency's major unit) so a figure that ends without paise never
 * flickers paise on the way. Lands exactly on `to`, whatever its remainder.
 */
export function rollFrame(from: bigint, to: bigint, p: number, unit = 1n): bigint {
  if (p >= 1 || unit <= 0n) return to;
  // Interpolate in minor units, snap to whole units, and never leave the [from, to] range.
  const v = lerpBig(from, to, easeOutCubic(p));
  const snapped = ((v + unit / 2n) / unit) * unit;
  const [lo, hi] = from < to ? [from, to] : [to, from];
  return snapped < lo ? lo : snapped > hi ? hi : snapped;
}
