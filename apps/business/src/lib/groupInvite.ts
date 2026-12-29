/**
 * The pure half of "joining a group is yours to accept": what the invite card
 * and the member list decide without a component in sight, so a test can pin
 * each decision.
 *
 * Somebody who is already on Waves is added to a group as a placeholder plus an
 * invite addressed to their account. They are not a member until they Join.
 */

import type { GroupInviteState, MemberLinkForMe } from '@/data/api';
import type { UiStrings } from '@/i18n';

/** Invites (somebody added me) and link asks (an admin says "you are Renny"), apart. */
export function splitAsks(rows: readonly MemberLinkForMe[]): {
  invites: MemberLinkForMe[];
  links: MemberLinkForMe[];
} {
  return {
    invites: rows.filter((row) => row.kind === 'invite'),
    links: rows.filter((row) => row.kind !== 'invite'),
  };
}

/** The member-list label for a placeholder: Invited · waiting, Declined, or null when it has no invite. */
export function inviteLabel(
  status: GroupInviteState['status'] | undefined,
  t: UiStrings,
): string | null {
  if (status === 'pending') return t.link.invitedWaiting;
  if (status === 'declined') return t.link.invitedDeclined;
  return null;
}

export function inviteStatusByMember(
  rows: readonly GroupInviteState[] | undefined,
): Map<string, GroupInviteState['status']> {
  return new Map((rows ?? []).map((row) => [row.member_id, row.status]));
}
