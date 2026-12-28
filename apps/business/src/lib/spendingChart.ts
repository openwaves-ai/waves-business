/** A smooth line through the points (Catmull-Rom as cubic Béziers, no overshoot below `floor`). */
export function smoothPath(points: readonly { x: number; y: number }[], floor: number): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0]!.x} ${points[0]!.y}`;
  let d = `M ${points[0]!.x} ${points[0]!.y}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] ?? points[i]!;
    const p1 = points[i]!;
    const p2 = points[i + 1]!;
    const p3 = points[i + 2] ?? p2;
    const c1y = Math.min(p1.y + (p2.y - p0.y) / 6, floor);
    const c2y = Math.min(p2.y - (p3.y - p1.y) / 6, floor);
    d += ` C ${p1.x + (p2.x - p0.x) / 6} ${c1y} ${p2.x - (p3.x - p1.x) / 6} ${c2y} ${p2.x} ${p2.y}`;
  }
  return d;
}
