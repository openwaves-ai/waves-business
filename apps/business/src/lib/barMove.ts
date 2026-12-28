/** How a bar move reaches its href without ever unmounting a group root. */
export type BarMove = 'navigate' | 'push' | 'replace' | 'dismissTo';

/**
 * Group-root hrefs (`/group/:id?...`: Home, Transactions, Planning) are one mounted screen:
 * from the root `navigate` swaps its params in place, from a pushed tab `dismissTo` pops back
 * to it. Separate routes (Reports, Members, company sub-tabs) are pushed from the root and
 * replace each other, so the root is never rebuilt and the stack never grows.
 */
export function barMove(segments: readonly string[], href: string): BarMove {
  const targetRoot = (href.split('?')[0] ?? '').split('/').filter(Boolean).length <= 2;
  if (segments[0] !== 'group') return targetRoot ? 'dismissTo' : 'push';
  const atRoot = segments.length <= 2;
  if (targetRoot) return atRoot ? 'navigate' : 'dismissTo';
  return atRoot ? 'push' : 'replace';
}
