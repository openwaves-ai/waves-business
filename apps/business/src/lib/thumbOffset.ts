/** Where a side of a segmented control was laid out, measured from the physical left of its track. */
export interface Segment {
  readonly x: number;
  readonly w: number;
}

/**
 * How far the thumb moves from `start: 0` inside a 1dp border to sit on `on`. In a right-to-left screen
 * `start` is the right edge (and so is `left`, which React Native swaps), and `translateX` is never mirrored.
 */
export function thumbOffset(on: Segment, other: Segment, rtl: boolean): number {
  if (!rtl) return on.x - 1;
  // The padding is the same at both ends, so the outer edges of the two sides give the track's width.
  const track = Math.min(on.x, other.x) + Math.max(on.x + on.w, other.x + other.w);
  return on.x + on.w - (track - 1);
}
