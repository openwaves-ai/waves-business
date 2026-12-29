/** Small layout decisions shared with tests so regressions can be exercised without mounting native views. */
export function overflowMenuHeight(contentHeight: number, room: number, estimate: number): number {
  return Math.min(contentHeight || estimate, Math.max(0, room));
}
