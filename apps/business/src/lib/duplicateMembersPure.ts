import { bestNameMatch } from '@waves/core';


/**
 * The placeholder a joiner most likely is, or null. Only a strong, unique match
 * is pre-selected; the person can always choose "I'm new" or another name.
 */
export function likelyClaim(
  joinerName: string | null | undefined,
  claimable: readonly { memberId: string; name: string | null }[],
): string | null {
  if (!joinerName?.trim()) return null;
  return bestNameMatch(joinerName, claimable, (c) => c.name)?.memberId ?? null;
}
