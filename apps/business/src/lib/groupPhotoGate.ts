/**
 * The rule the group-photo control obeys: a real photo is a paid feature, a
 * cover emoji is free for everyone. The server answers "is this group (or its
 * creator) paid" over the `waves_can_upload_group_photo` RPC; this module turns
 * that answer — and its loading state — into the small decisions the two photo
 * screens (new group, group settings) need, kept pure so they can be tested
 * without a renderer or the network.
 */

/** What the photo control should show. */
export type PhotoGateStatus = 'loading' | 'allowed' | 'locked';

/**
 * The gate, from the RPC's boolean and whether it is still in flight. An
 * undefined answer counts as loading: better to hold on the always-safe
 * icon-only affordance for a moment than to flash a picker and snatch it back.
 */
export function photoGateStatus(
  canUpload: boolean | undefined,
  isLoading: boolean,
): PhotoGateStatus {
  if (isLoading || canUpload === undefined) return 'loading';
  return canUpload ? 'allowed' : 'locked';
}

/**
 * The `p_group_id` argument for `waves_can_upload_group_photo`: a group's id for
 * an existing group, or `null` when creating one — a new group has only its
 * creator, so the server gates on the creator's own subscription.
 */
export function photoGateParam(groupId: string | null | undefined): string | null {
  return groupId ?? null;
}
