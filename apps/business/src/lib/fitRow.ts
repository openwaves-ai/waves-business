/**
 * Whether things fit beside each other, from measured widths. Android's wrapping did not put a
 * wide Tamil control under a name when it should have, so the rows measure and decide themselves.
 */

import { wordWidth } from '@/lib/textRoom';

/** Does `side` leave the text beside it at least `room` (given at normal text size)? */
export function sideFits(o: {
  row: number;
  side: number;
  gap: number;
  room: number;
  fontScale?: number;
}): boolean {
  if (o.row <= 0 || o.side <= 0) return true;
  return o.row - o.side - o.gap >= o.room * (o.fontScale ?? 1);
}

/**
 * How many equal buttons share a line: all, else two, else one. `needs` are the widths the buttons
 * want. A label that is cut reports its button's own width and more, so it never counts as fitting.
 */
export function buttonsPerRow(row: number, needs: readonly number[], gap: number): number {
  const count = Math.max(1, needs.length);
  if (row <= 0) return count;
  const widest = Math.max(0, ...needs);
  for (const n of [count, 2]) {
    if (n <= count && widest <= (row - gap * (n - 1)) / n) return n;
  }
  return 1;
}

const MIN_TILE_SCALE = 0.8;

/** The label size at which the longest word fits a tile; unchanged when even the smallest would not do. */
export function tileLabelSize(label: string, room: number, size: number): number {
  const widest = Math.max(...label.split(/\s+/).map((w) => wordWidth(w, size)));
  if (widest <= room) return size;
  const scale = room / widest;
  return scale < MIN_TILE_SCALE ? size : Math.floor(size * scale * 10) / 10;
}
