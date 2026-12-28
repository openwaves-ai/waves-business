/**
 * Receipt markup — the small vector overlay a person draws over a receipt image
 * (A46). It is stored as data on the attachment row, never baked into the pixels,
 * so it stays editable and the same image serves everyone.
 *
 * Every coordinate is normalised to the image: `0..1` across the width and the
 * height, and a stroke width / text size is a fraction of the image's smaller
 * edge. That way the overlay lines up whatever size the image is drawn at — a
 * thumbnail, a full-screen zoom, another phone.
 *
 * The parser is defensive: the JSON came from the database (which a determined
 * client could have written directly), so it clamps every number into range and
 * caps the counts, and a value it cannot make sense of is dropped rather than
 * trusted. A garbage blob parses to an empty overlay, never a crash.
 */

/** A freehand stroke: a flat list of points `[x0, y0, x1, y1, …]`, each 0..1. */
export interface AnnotStroke {
  readonly color: string;
  readonly width: number;
  readonly points: readonly number[];
}

/** A text note anchored at (x, y) in 0..1 image space; `size` is a fraction of
 *  the image's smaller edge. */
export interface AnnotText {
  readonly x: number;
  readonly y: number;
  readonly color: string;
  readonly size: number;
  readonly text: string;
}

export interface Annotations {
  readonly strokes: readonly AnnotStroke[];
  readonly texts: readonly AnnotText[];
}

/**
 * The letterboxed rectangle an image of `natural` size is drawn at when fit
 * (`contain`) inside a `box`. Both the editor and the viewer size the image and
 * its overlay to this exact rectangle so normalised markup lines up with the
 * pixels. Falls back to the whole box until the natural size is known.
 */
export function containRect(
  box: { w: number; h: number },
  natural: { w: number; h: number },
): { x: number; y: number; w: number; h: number } {
  if (box.w <= 0 || box.h <= 0 || natural.w <= 0 || natural.h <= 0) {
    return { x: 0, y: 0, w: box.w, h: box.h };
  }
  const scale = Math.min(box.w / natural.w, box.h / natural.h);
  const w = natural.w * scale;
  const h = natural.h * scale;
  return { x: (box.w - w) / 2, y: (box.h - h) / 2, w, h };
}
