/**
 * Every read and write the app performs, in one file.
 *
 * Reads go straight to PostgREST — RLS decides what comes back, so there is no
 * "am I allowed?" check in the client (ADR-013). Writes that touch money go
 * through the `expense-write` edge function or a SECURITY DEFINER RPC, because
 * the server must own share computation and authorization (TDR §4).
 */

import {
  DEFAULT_NOTIFICATION_PREFS,
  normaliseEmail,
  normalisePhone,
  type DeviceLimitStatus,
  type DeviceSession,
  type FxRecord,
  type GroupUnits,
  type NotificationPrefs,
  type SpendingRow,
  accountDb,
  SERVER_FUNCTIONS,
} from '@waves/core';

import { isDemoGroupId } from '@/demo/ids';
import { activeStrings } from '@/i18n';
import type { DeviceIdentity } from '@/lib/device';
import { attachPhoneCode, sendPhoneCode } from '@/lib/phoneAuth';
import { readFxReply, StaleFxRateError } from '@/lib/fxStale';
import { imageUrl, putImage, removeImage } from '@/lib/storage';
import { authedAccountRpc, authedMyProfile, authedRpc, backend } from '@/lib/backend';
import type { PastPersonRow } from '@/lib/companyPastPeople';
import type { GroupType } from './types';

// ──────────────────────────────────────────────────────────── writes ──

export async function createGroup(input: {
  /** Optional. A group with no name is labelled by who is in it. */
  name?: string | null;
  type: GroupType;
  currency: string;
  emoji?: string | null;
  simplify?: boolean;
  groupId?: string;
  photoPath?: string | null;
  /**
   * ISO-3166 alpha-2. Decides which payment rails the group is offered. Null
   * falls back to the creator's own country server-side, and then to nothing —
   * which is a supported state, not a broken one.
   */
  country?: string | null;
  /**
   * The creator's own membership id, chosen by the client so an expense created
   * in the same breath (an offline IOU) can name it before the server assigns
   * one. Omitted, the server mints it as before.
   */
  creatorMemberId?: string;
}): Promise<string> {
  const { data, error } = await backend.rpc('waves_create_group', {
    p_name: input.name?.trim() || null,
    p_type: input.type,
    p_currency: input.currency,
    p_emoji: input.emoji ?? null,
    p_simplify: input.simplify ?? true,
    p_group_id: input.groupId ?? null,
    p_photo_path: input.photoPath ?? null,
    p_country: input.country ?? null,
    p_creator_member_id: input.creatorMemberId ?? null,
  });
  if (error) throw new Error(error.message);
  return data as string;
}

// ────────────────────────────────────────── group photos (Storage) ──

const PHOTO_BUCKET = 'group-photos';

/**
 * Upload a cover photo for a group.
 *
 * The path is always `<groupId>/cover.<ext>`, which is what the storage
 * policies key off: only members of that group can read or write under it.
 * `upsert` because replacing the photo is the common case and a second object
 * per change would quietly eat the free tier (ADR-011).
 */
/**
 * A new name for every upload of a replaceable picture (cover, logo, avatar).
 * Overwriting `<group>/logo.jpg` in place left the row unchanged, so no other
 * phone could tell the picture had changed and each kept its cached copy; a new
 * path changes the row, which syncs to every member like any other edit.
 */
function imageVersion(): string {
  return Date.now().toString(36);
}

export async function uploadGroupPhoto(input: {
  groupId: string;
  base64: string;
  mimeType?: string | null;
  /** A company logo is stored as `logo.*` so it draws fitted on white (GroupPhoto). */
  kind?: 'cover' | 'logo';
}): Promise<string> {
  const mime = normaliseImageMime(input.mimeType);
  const path = `${input.groupId}/${input.kind ?? 'cover'}-${imageVersion()}.${imageExt(mime)}`;

  await putImage({
    bucket: PHOTO_BUCKET,
    path,
    base64: input.base64,
    contentType: mime,
    groupId: input.groupId,
  });

  const { error: linkError } = await backend
    .from('groups')
    .update({ photo_path: path })
    .eq('id', input.groupId);
  if (linkError) throw new Error(linkError.message);

  return path;
}

/** Signed because the bucket is private — a group photo is not public data. */
export async function groupPhotoUrl(path: string | null): Promise<string | null> {
  return imageUrl(PHOTO_BUCKET, path);
}

export async function removeGroupPhoto(groupId: string, path: string | null): Promise<void> {
  await removeImage(PHOTO_BUCKET, path);
  const { error } = await backend.from('groups').update({ photo_path: null }).eq('id', groupId);
  if (error) throw new Error(error.message);
}

/**
 * May a real photo be set on this group — or, with no group yet, on the group
 * the caller is about to create? A group photo is a paid feature; a cover emoji
 * stays free. True when anyone in the group is paid (or the group holds a pass);
 * for a new group that is just "is the creator paid".
 *
 * Answered by a SECURITY DEFINER RPC because a member cannot read another
 * member's subscription under RLS — the server returns only the boolean, never
 * whose subscription it was. Pass `null` for the new-group case.
 */
export async function canUploadGroupPhoto(groupId: string | null): Promise<boolean> {
  if (isDemoGroupId(groupId)) return false;
  const { data, error } = await backend.rpc('waves_can_upload_group_photo', {
    p_group_id: groupId,
  });
  if (error) throw new Error(error.message);
  return data === true;
}

/**
 * The signed-in caller's own image-storage usage (A44), for the settings meter.
 *
 * `used` counts only the bytes that are charged against a ceiling — a paid
 * account, whose bytes are never counted, reads 0 used — and `cap` is the
 * current free-tier ceiling. Answered by a `SECURITY DEFINER` RPC scoped hard to
 * the caller's own profile, so it reveals nobody else's tally.
 */
export async function myStorageUsage(): Promise<{ usedBytes: number; capBytes: number }> {
  const { data, error } = await backend.rpc('waves_my_storage_usage');
  if (error) throw new Error(error.message);
  const row = (data as { used_bytes: number; cap_bytes: number }[] | null)?.[0];
  return { usedBytes: Number(row?.used_bytes ?? 0), capBytes: Number(row?.cap_bytes ?? 0) };
}

/** The bucket accepts three types; anything else is stored as JPEG. */
function normaliseImageMime(mimeType: string | null | undefined): string {
  if (mimeType === 'image/png' || mimeType === 'image/webp') return mimeType;
  return 'image/jpeg';
}

function imageExt(mime: string): string {
  return mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
}

// ───────────────────────────────────────── profile photos (Storage) ──

const AVATAR_BUCKET = 'avatars';

/**
 * Upload your own profile photo.
 *
 * `<profileId>/avatar.<ext>`, which the storage policies key off: you may write
 * only under your own id, and it is readable by people who are in a group with
 * you. `upsert`, so changing your picture replaces the object rather than
 * leaving the old one behind to be paid for forever (ADR-011).
 *
 * `avatar_url` holds the storage path, not a URL — the bucket is private, so
 * what is displayed is a signed URL resolved at read time. Google sign-in fills
 * the same column with a real https URL; `avatarPhotoUrl` tells them apart.
 */
export async function uploadAvatar(input: {
  profileId: string;
  base64: string;
  mimeType?: string | null;
  /** The value being replaced: its object is deleted once the new one is linked (best effort). */
  previous?: string | null;
}): Promise<string> {
  const mime = normaliseImageMime(input.mimeType);
  const path = `${input.profileId}/avatar-${imageVersion()}.${imageExt(mime)}`;

  await putImage({ bucket: AVATAR_BUCKET, path, base64: input.base64, contentType: mime });

  const { error: linkError } = await accountDb(backend)
    .from('profiles')
    .update({ avatar_url: path })
    .eq('id', input.profileId);
  if (linkError) throw new Error(linkError.message);
  // Every upload has its own name, so the replaced one is ours to drop. A provider
  // URL (Google sign-in) is not an object in the bucket.
  const old = input.previous;
  if (old && old !== path && !/^https?:\/\//.test(old)) {
    await removeImage(AVATAR_BUCKET, old).catch(() => undefined);
  }

  return path;
}

/**
 * Resolve whatever is in `avatar_url` to something an Image can display.
 *
 * Two kinds of value live in that column: a storage path this app wrote, and an
 * https URL that came from an OAuth provider at sign-up. Signing the second
 * would fail, and returning the first unsigned would 404, so the shape of the
 * value decides.
 */
export async function avatarPhotoUrl(value: string | null): Promise<string | null> {
  if (!value) return null;
  if (/^https?:\/\//.test(value)) return value;
  return imageUrl(AVATAR_BUCKET, value);
}

export async function removeAvatar(profileId: string, value: string | null): Promise<void> {
  // Only ours to delete. A provider URL is not an object in the bucket.
  if (value && !/^https?:\/\//.test(value)) {
    await removeImage(AVATAR_BUCKET, value);
  }
  const { error } = await accountDb(backend)
    .from('profiles')
    .update({ avatar_url: '' })
    .eq('id', profileId);
  if (error) throw new Error(error.message);
}

async function readFunctionError(error: unknown): Promise<string> {
  const context = (error as { context?: Response }).context;
  if (context && typeof context.json === 'function') {
    // Read before the body, because `json()` consumes it and there is no second
    // chance at the headers afterwards on some runtimes.
    const retryAfter = Number(context.headers?.get?.('Retry-After') ?? '');
    try {
      const body = (await context.json()) as { code?: string; message?: string };

      // The one refusal a person meets while doing nothing wrong, so it is the
      // one that gets said in their own language. Everything else here is a
      // developer-facing code and stays as it is: `NOT_A_MEMBER` in front of
      // somebody is a bug report, and dressing it up as a sentence would hide
      // one.
      if (body?.code === 'RATE_LIMITED') {
        const strings = activeStrings();
        return Number.isFinite(retryAfter) && retryAfter > 60
          ? strings.common.tooFastLater
          : strings.common.tooFastMoment;
      }

      if (body?.message) return body.code ? `${body.code}: ${body.message}` : body.message;
    } catch {
      /* fall through to the generic message */
    }
  }
  return error instanceof Error ? error.message : String(error);
}

export async function updateGroup(
  groupId: string,
  patch: Partial<{
    name: string | null;
    /** Normalise through `normaliseGroupDescription` before sending: NULL, not
     *  '', and never longer than the column's CHECK allows. */
    description: string | null;
    type: GroupType;
    cover_emoji: string | null;
    photo_path: string | null;
    simplify_debts: boolean;
    default_currency: string;
    /** ISO-3166 alpha-2 — decides which payment rails the group is offered. */
    country_code: string | null;
    archived_at: string | null;
    start_date: string | null;
    end_date: string | null;
    time_zone: string;
    remind_daily: boolean;
    remind_morning_at: string;
    remind_evening_at: string;
    /** Normalise through `normaliseGroupTag`: NULL, not '', max 24 chars. */
    custom_tag: string | null;
    /** A `GROUP_COVER_COLORS` key, or null to go back to the app's colour. */
    cover_color: string | null;
    /** The families, or null for none. Admin-only: /sync and the column guard refuse anyone else. */
    units: GroupUnits | null;
    /** 'split' | 'pool'. Admin-only: /sync and the column guard refuse anyone else. */
    ledger_mode: 'split' | 'pool';
    /**
     * Content-guard token: the units map the edit was made FROM (the screen's
     * current mirror/optimistic value). Sent alongside `units` so /sync can
     * compare by content and detect a concurrent edit without being confused by
     * an unrelated group rename (which bumps updated_seq but not units).
     * Never written to the groups row — only read by the guard on the server.
     */
    baseUnits: GroupUnits | null;
  }>,
): Promise<void> {
  // baseUnits is a sync-only guard token consumed by /sync on the server;
  // it must never reach the groups column (PostgREST would reject it).
  const { baseUnits: _, ...dbPatch } = { ...patch };
  const { error } = await backend.from('groups').update(dbPatch).eq('id', groupId);
  if (error) throw new Error(error.message);
}

/** Rename a ghost, or set a per-group VPA override on your own membership. */
export async function updateMember(
  memberId: string,
  patch: Partial<{ ghost_name: string; vpa: string | null }>,
): Promise<void> {
  const { error } = await backend.from('group_members').update(patch).eq('id', memberId);
  if (error) throw new Error(error.message);
}

/**
 * Promote a member to admin, or demote one back. Admin-only and last-admin
 * safety live in the RPC — a role is never a column a client writes, so this
 * cannot go through `updateMember` (a trigger would reject it).
 */
export async function setMemberRole(
  memberId: string,
  role: 'admin' | 'manager' | 'member',
): Promise<void> {
  const { error } = await backend.rpc('waves_set_member_role', {
    p_member_id: memberId,
    p_role: role,
  });
  if (error) throw new Error(error.message);
}

/**
 * An admin takes somebody out of the group. The same soft exit as leaving, done
 * to another person, so it cannot be a plain update (the policy only lets you
 * write your own row): `waves_remove_member` checks the caller is an admin, will
 * not remove yourself, and keeps every expense and balance.
 */
export async function removeMember(memberId: string): Promise<void> {
  const { error } = await backend.rpc('waves_remove_member', { p_member_id: memberId });
  if (error) throw new Error(error.message);
}

/** Leaving is a soft exit: history stays, the person stops accruing new shares. */
export async function leaveGroup(memberId: string): Promise<void> {
  const { error } = await backend
    .from('group_members')
    .update({ left_at: new Date().toISOString() })
    .eq('id', memberId);
  if (error) throw new Error(error.message);
}

/**
 * Delete a group for everyone (A49) — Splitwise-style. A group-wide tombstone,
 * not a row delete: the ledger stays append-only (ADR-004), the group simply
 * leaves every member's lists on their next sync.
 *
 * Admin-only is enforced in `waves_delete_group`, not here — the button only
 * offers it to an admin, so the coded refusal is defence-in-depth. It is turned
 * into a sentence the same way `importLedger` maps its codes.
 *
 * There is deliberately no settled-only refusal to map any more: an admin may
 * delete a group with balances still open in it. The client warns, in as many
 * words, that doing so destroys the record of those debts for every member —
 * see `confirmDelete` on the group settings screen.
 */
export async function deleteGroup(groupId: string): Promise<void> {
  const { error } = await backend.rpc('waves_delete_group', { p_group_id: groupId });
  if (error) {
    const code = /^([A-Z_]+):/.exec(error.message)?.[1];
    const strings = activeStrings();
    // Carry the coded reason on the Error so the caller can pick the right
    // localized line in the render locale. The message is still a sentence (not
    // raw PostgREST) for any non-UI consumer / crash report; the unknown case
    // keeps the raw message, which the UI runs through friendlyError so it is
    // never shown verbatim.
    const thrown = new Error(code === 'NOT_ADMIN' ? strings.group.deleteAdminOnly : error.message);
    if (code === 'NOT_ADMIN') {
      (thrown as { code?: string }).code = code;
    }
    throw thrown;
  }
}

// ─────────────────────────────────────────────── invites (ADR-006) ──

// Re-exported rather than defined here — `@/lib/webUrl` is the single source
// for the site's domain, shared with the QR scanner's host allowlist so the
// two can never drift apart. See that file for why.
export { INVITE_BASE, groupJoinLink } from '@/lib/webUrl';

export interface InvitePreview {
  group: {
    id: string;
    name: string;
    cover_emoji: string | null;
    default_currency: string;
    type?: string;
  } | null;
  memberCount: number;
  claimable: { memberId: string; name: string | null }[];
  /** A vendor's own invite: the join screen speaks of bills, not expenses and leave. */
  vendor?: boolean;
}

export async function previewInvite(token: string): Promise<InvitePreview> {
  const { data, error } = await backend.functions.invoke(SERVER_FUNCTIONS.inviteAccept, {
    body: { token, mode: 'preview' },
  });
  if (error) throw new Error(await readFunctionError(error));
  // A company preview carries the group only (members stay private); the join screen reads both.
  return { memberCount: 0, claimable: [], ...(data as Partial<InvitePreview>) } as InvitePreview;
}

/**
 * Two outcomes, because claiming a place is a request now (ADR-006).
 *
 * Joining as somebody new is immediate and comes back with a `memberId`.
 * Claiming a ghost comes back `pending`: an admin of the group has to agree,
 * and until they do the arrival is not in the group. Handing the place over on
 * request would let anybody holding the link inherit that name's whole
 * history.
 */
export type AcceptedInvite =
  | {
      group: { id: string; name: string; type?: string };
      memberId: string;
      claimed?: boolean;
      /** The link was a vendor's own invite: they land on their ledger. */
      vendor?: boolean;
    }
  | {
      group: { id: string; name: string };
      pending: true;
      claimId: string;
      alreadyPending: boolean;
    };

export async function acceptInvite(input: {
  token: string;
  claimMemberId?: string | null;
  displayName?: string | null;
}): Promise<AcceptedInvite> {
  const { data, error } = await backend.functions.invoke(SERVER_FUNCTIONS.inviteAccept, {
    body: { ...input, mode: 'join' },
  });
  if (error) throw new Error(await readFunctionError(error));
  return data as AcceptedInvite;
}

// ──────────────────────────── claiming somebody's place (ADR-006) ──

export interface PendingClaim {
  id: string;
  member_id: string;
  ghost_name: string | null;
  requester_name: string | null;
  requested_name: string | null;
  created_at: string;
}

/** What an admin of this group has been asked. Empty for everybody else. */
export async function fetchMemberClaims(groupId: string): Promise<PendingClaim[]> {
  if (isDemoGroupId(groupId)) return [];
  const { data, error } = await backend.rpc('waves_group_member_claims', { p_group_id: groupId });
  if (error) throw new Error(error.message);
  return (data ?? []) as PendingClaim[];
}

/**
 * An admin answering. Approving is the claim itself — one UPDATE inside the
 * function moves the ghost row to the person, so nothing is copied and every
 * share and settlement filed against that name comes with it.
 */
export async function decideMemberClaim(
  claimId: string,
  approve: boolean,
): Promise<{ ok: boolean; reason?: string; status?: string }> {
  const { data, error } = await backend.rpc('waves_decide_member_claim', {
    p_claim_id: claimId,
    p_approve: approve,
  });
  if (error) throw new Error(error.message);
  return (data ?? { ok: false }) as { ok: boolean; reason?: string; status?: string };
}

/**
 * "This is me": a member already in the group asks for the placeholder that
 * was added for them. An admin asking is confirmed on the spot (`approved`);
 * anybody else waits for an admin (`pending`). Refused with `HAS_HISTORY` when
 * the asker's own row already has money on it, which an append-only ledger
 * cannot move.
 */
export async function claimMemberAsMe(
  memberId: string,
): Promise<{ ok: boolean; reason?: string; status?: string }> {
  const { data, error } = await backend.rpc('waves_claim_member_as_me', {
    p_member_id: memberId,
  });
  if (error) throw new Error(error.message);
  return (data ?? { ok: false }) as { ok: boolean; reason?: string; status?: string };
}

// ──────────────── an admin saying who a placeholder is (link_placeholder_member) ──

/** The answer every link call gives: `ok`, or a reason the screen can word. */
export interface LinkVerdict {
  ok: boolean;
  reason?: string;
  status?: string;
  /** The ask, when one was made or is already waiting. */
  request_id?: string;
  /** The member the person is (or now is) in this group. */
  member_id?: string;
  already_pending?: boolean;
  bills?: number;
}

/** An ask this group's admins are waiting on. */
export interface PendingMemberLink {
  id: string;
  member_id: string;
  target_id: string;
  target_name: string | null;
  target_avatar: string | null;
  created_at: string;
}

/** An ask addressed to me: "Madan says you are Renny in Goa trip". */
export interface MemberLinkForMe {
  id: string;
  group_id: string;
  group_name: string | null;
  member_id: string;
  ghost_name: string | null;
  requester_name: string | null;
  created_at: string;
  /** 'invite': somebody added me to the group and I must accept. Older servers omit it. */
  kind?: 'link' | 'invite';
  group_type?: string | null;
}

/** Where an Invited placeholder stands, for the member list. */
export interface GroupInviteState {
  member_id: string;
  status: 'pending' | 'declined';
}

/** Somebody the viewer already shares a group with, offered as "who Renny is". */
export interface LinkCandidate {
  profile_id: string;
  display_name: string;
  avatar_url: string | null;
}

/**
 * B. The person is not in the group: ask them. Comes back `pending` (or
 * `ALREADY_IN_GROUP` with their `member_id`, which is a merge instead).
 */
export async function requestMemberLink(
  memberId: string,
  targetProfileId: string,
): Promise<LinkVerdict> {
  const { data, error } = await backend.rpc('waves_request_member_link', {
    p_member_id: memberId,
    p_target_profile_id: targetProfileId,
  });
  if (error) throw new Error(error.message);
  return (data ?? { ok: false }) as LinkVerdict;
}

/** The person asked answers: accepting takes the place and its history. */
export async function decideMemberLink(requestId: string, accept: boolean): Promise<LinkVerdict> {
  const { data, error } = await backend.rpc('waves_decide_member_link', {
    p_request_id: requestId,
    p_accept: accept,
  });
  if (error) throw new Error(error.message);
  return (data ?? { ok: false }) as LinkVerdict;
}

/** Who in this group is Invited · waiting, or declined. Online only, like the other link reads. */
export async function fetchGroupInvites(groupId: string): Promise<GroupInviteState[]> {
  if (isDemoGroupId(groupId)) return [];
  const { data, error } = await backend.rpc('waves_group_invites', { p_group_id: groupId });
  if (error) throw new Error(error.message);
  return (data ?? []) as GroupInviteState[];
}

/** The asker (or an admin) takes the ask back. */
export async function cancelMemberLink(requestId: string): Promise<LinkVerdict> {
  const { data, error } = await backend.rpc('waves_cancel_member_link', {
    p_request_id: requestId,
  });
  if (error) throw new Error(error.message);
  return (data ?? { ok: false }) as LinkVerdict;
}

/** What this group's admins have asked and are waiting on. Empty for others. */
export async function fetchGroupMemberLinks(groupId: string): Promise<PendingMemberLink[]> {
  if (isDemoGroupId(groupId)) return [];
  const { data, error } = await backend.rpc('waves_group_member_links', { p_group_id: groupId });
  if (error) throw new Error(error.message);
  return (data ?? []) as PendingMemberLink[];
}

/** The asks waiting on me. */
export async function fetchMyMemberLinks(): Promise<MemberLinkForMe[]> {
  const { data, error } = await authedRpc('waves_my_member_links');
  if (error) throw new Error(error.message);
  return (data ?? []) as MemberLinkForMe[];
}

/** Who a placeholder could be: the people I share a group with, not already here. */
export async function fetchMemberLinkCandidates(groupId: string): Promise<LinkCandidate[]> {
  if (isDemoGroupId(groupId)) return [];
  const { data, error } = await backend.rpc('waves_member_link_candidates', {
    p_group_id: groupId,
  });
  if (error) throw new Error(error.message);
  return (data ?? []) as LinkCandidate[];
}

/** People from the viewer's other companies (admin only; the server enforces it). */
export async function fetchCompanyPastPeople(groupId: string): Promise<PastPersonRow[]> {
  const { data, error } = await backend.rpc('waves_company_past_people', {
    p_target_group: groupId,
  });
  if (error) throw new Error(error.message);
  return (data ?? []) as PastPersonRow[];
}

export async function addCompanyPastPeople(
  groupId: string,
  sourceMemberIds: readonly string[],
): Promise<void> {
  const { error } = await backend.rpc('waves_company_add_past_people', {
    p_target_group: groupId,
    p_source_member_ids: sourceMemberIds,
  });
  if (error) throw new Error(error.message);
}

/**
 * The group's durable join link (WhatsApp-style): a stable, re-showable token,
 * made on first use. Any member may fetch it; it is the same token on every call
 * while it is live, so the QR is stable across opens and devices.
 */
export async function ensureGroupJoinToken(groupId: string): Promise<string> {
  const { data, error } = await backend.rpc('waves_ensure_group_join_token', {
    p_group_id: groupId,
  });
  if (error) throw new Error(error.message);
  return data as string;
}

/** A fresh link; the old one stops working, which is what lets an admin invite back someone they removed. */
export async function resetGroupJoinToken(groupId: string): Promise<string> {
  const { data, error } = await backend.rpc('waves_reset_group_join_token', {
    p_group_id: groupId,
  });
  if (error) throw new Error(error.message);
  return data as string;
}

// ──────────────────────────────────────── export (ADR-012) ──

export interface ExportResult {
  filename: string;
  contentType: string;
  content: string;
  /** 'base64' when `content` is binary (PDF); text formats omit it. */
  encoding?: 'utf8' | 'base64';
}

export async function exportData(input: {
  groupId?: string;
  format: 'json' | 'csv' | 'pdf';
  csvSeparator?: string;
}): Promise<ExportResult> {
  const { data, error } = await backend.functions.invoke(SERVER_FUNCTIONS.exportData, {
    body: input,
  });
  if (error) throw new Error(await readFunctionError(error));
  return data as ExportResult;
}

// ─────────────────────────────── notification preferences (ADR-010) ──

/**
 * Re-exported from `@waves/core`, where the shape lives. It used to be declared
 * here as well, and the two copies had already drifted apart from the SQL that
 * actually obeys the keys — see the note on the source.
 */
export { DEFAULT_NOTIFICATION_PREFS, type NotificationPrefs };

export async function fetchNotificationPrefs(profileId: string): Promise<NotificationPrefs> {
  const { data, error } = await authedMyProfile('notification_prefs', profileId, 'single');
  if (error) throw new Error(error.message);
  return { ...DEFAULT_NOTIFICATION_PREFS, ...((data?.notification_prefs ?? {}) as object) };
}

export async function saveNotificationPrefs(
  profileId: string,
  prefs: NotificationPrefs,
): Promise<void> {
  const { error } = await accountDb(backend)
    .from('profiles')
    .update({ notification_prefs: prefs })
    .eq('id', profileId);
  if (error) throw new Error(error.message);
}

// ───────────────────────── turning a guest into a real account (ADR-006) ──
// You can use Waves without giving it anything. Adding an email or a phone
// number later is what makes the account reachable from a second device — it
// does not create a new account, so nothing entered as a guest is lost.

export enum ContactChannel {
  Email = 'email',
  Phone = 'phone',
}

/**
 * Attach a contact to the current (possibly anonymous) user. Supabase sends a
 * six-digit code; nothing changes until `confirmContact` verifies it.
 */
export async function startAddingContact(channel: ContactChannel, value: string): Promise<void> {
  // Normalised here rather than sent as typed. A number without a country code
  // is refused with a sentence somebody can act on, instead of whatever the
  // auth service says about it — and it is the same rule the invite columns
  // enforce in the database, so one form cannot accept what another rejects.
  const normalised = channel === 'email' ? normaliseEmail(value) : normalisePhone(value);
  // A phone number is proved by Firebase, the same way signing in with one is.
  // Not by GoTrue: it would send the code through whatever SMS provider the
  // project has, which is the arrangement this app deliberately does not have —
  // and two ways of verifying a number is how they drift into disagreeing.
  if (channel === 'phone') {
    await sendPhoneCode(normalised);
    return;
  }
  const { error } = await backend.auth.updateUser({ email: normalised });
  if (error) throw new Error(describeAuthError(error.message, channel));
}

export async function confirmContact(
  channel: ContactChannel,
  value: string,
  token: string,
): Promise<void> {
  const normalised = channel === 'email' ? normaliseEmail(value) : normalisePhone(value);
  if (channel === 'phone') {
    await attachPhoneCode(normalised, token.trim());
    return;
  }
  const { error } = await backend.auth.verifyOtp({
    email: normalised,
    token: token.trim(),
    type: 'email_change',
  });
  if (error) throw new Error(error.message);
}

/**
 * Take a phone number or an email off the account.
 *
 * The rules live on the server (`contact-unlink`), not here: a contact can be
 * unlinked only a week after it was linked, never when it is the last way back
 * in, and a new one cannot be linked for a week after. The screen reads the same
 * dates to explain itself, but the function is what refuses. Its `message` is
 * written to be read, so it is passed through as the error.
 */
export class ContactUnlinkRefused extends Error {
  constructor(
    readonly code: 'TOO_SOON' | 'LAST_SIGN_IN' | 'NOT_LINKED',
    /** When unlinking opens, for `TOO_SOON`; epoch ms, or null. */
    readonly unlockAt: number | null,
  ) {
    super(code);
    this.name = 'ContactUnlinkRefused';
  }
}

export async function unlinkContact(channel: ContactChannel): Promise<void> {
  const { data, error } = await backend.functions.invoke(SERVER_FUNCTIONS.contactUnlink, {
    body: { channel },
  });
  if (error) {
    // The refusals come back as a code the screen words in the person's own
    // language — the server's sentence is English only. Anything else is a
    // failure like any other.
    let refused: ContactUnlinkRefused | null = null;
    const response = (error as { context?: unknown }).context;
    if (response instanceof Response) {
      try {
        const body = (await response.clone().json()) as { code?: unknown; unlockAt?: unknown };
        if (
          body.code === 'TOO_SOON' ||
          body.code === 'LAST_SIGN_IN' ||
          body.code === 'NOT_LINKED'
        ) {
          const at = typeof body.unlockAt === 'string' ? Date.parse(body.unlockAt) : NaN;
          refused = new ContactUnlinkRefused(body.code, Number.isNaN(at) ? null : at);
        }
      } catch {
        // A body that is not our JSON says nothing worth showing.
      }
    }
    if (refused) throw refused;
    throw error;
  }
  if (!(data as { unlinked?: boolean } | null)?.unlinked) {
    throw new Error('Could not unlink that just now.');
  }
  // The user held on this device still carries the contact until the token is
  // reissued; refreshing is what makes the screen agree with the server.
  await backend.auth.refreshSession();
}

/**
 * When each channel was last unlinked, for the "add a new one from…" line.
 * Empty on any failure, including a server that predates the table: the server
 * still refuses a relink inside the week, so this is explanation, not the rule.
 */
export async function fetchContactUnlinks(): Promise<Partial<Record<ContactChannel, string>>> {
  try {
    const { data, error } = await accountDb(backend)
      .from('contact_unlinks')
      .select('channel, unlinked_at');
    if (error || !data) return {};
    const out: Partial<Record<ContactChannel, string>> = {};
    for (const row of data as { channel: string; unlinked_at: string }[]) {
      if (row.channel === ContactChannel.Email || row.channel === ContactChannel.Phone) {
        out[row.channel] = row.unlinked_at;
      }
    }
    return out;
  } catch {
    return {};
  }
}

/**
 * Both failures here are project configuration rather than anything the person
 * did wrong, and the raw messages ("Manual linking is disabled") would send
 * them looking for a mistake they did not make.
 */
function describeAuthError(message: string, channel: ContactChannel): string {
  if (/manual linking/i.test(message)) {
    return 'Linking a contact is switched off for this Waves server. Nothing is lost — carry on as a guest.';
  }
  if (channel === 'phone' && /provider|sms|not enabled|unsupported/i.test(message)) {
    return 'This Waves server cannot send SMS yet. Try an email address instead.';
  }
  return message;
}

// ───────────────────────────────────────────── exchange rates ──

/**
 * Today's mid-market rate, as the exact rational that gets stored on the
 * expense.
 *
 * This can fail — no network, no published rate for the pair — and that is not
 * an error worth blocking on. Typing the rate always works, and for a card
 * transaction it is the more accurate answer anyway, because the bank's rate
 * includes a markup no reference rate will ever match.
 */
export async function fetchFxRate(
  from: string,
  to: string,
  /**
   * The day (YYYY-MM-DD) the bill was paid, for a rate as of then. Omitted
   * means the latest. A function deployed before `date` existed ignores it and
   * answers with the latest, which the record's own `ts` makes visible.
   */
  date?: string,
): Promise<FxRecord> {
  const day = date ? `&date=${encodeURIComponent(date)}` : '';
  const { data, error } = await backend.functions.invoke(
    // `stale=1`: this build can be offered an older rate when every source is
    // down, because it never applies one without asking (see below).
    `${SERVER_FUNCTIONS.fxRate}?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}${day}&stale=1`,
    { method: 'GET' },
  );
  if (error) throw new Error(await readFunctionError(error));
  // A rate from another day (every provider down, or only a latest-only
  // source for a past bill). Thrown, not returned, so it can never land on a
  // bill unasked: the screens that offer "Rate from {date}" with Use and
  // Retry catch it. One that does not say its day is no rate at all.
  const reply = readFxReply(data);
  if (reply.kind === 'invalid') throw new Error(activeStrings().misc.rateFetchFailed);
  if (reply.kind === 'stale') throw new StaleFxRateError(reply.record, reply.day);
  return reply.record;
}

/** A person found by an exact email address or phone number. */
export interface FoundPerson {
  profile_id: string;
  display_name: string;
  avatar_url: string | null;
  /** You are already in a group together — so the next step is "open", not "add". */
  already_shared: boolean;
}

/**
 * Find one account by an exact email address or phone number.
 *
 * Exact match only, and only for somebody who has left that channel
 * discoverable. Null covers both "no such account" and "they have turned this
 * off", deliberately and identically — a switch that could be detected would be
 * the very oracle it exists to close.
 *
 * The server counts every call, hit or miss, against a daily ceiling. Past it
 * the RPC raises `LOOKUP_RATE_LIMIT`, which callers should show as a plain
 * "try again tomorrow" rather than a number.
 */
export async function findPerson(
  channel: 'email' | 'phone',
  value: string,
): Promise<FoundPerson | null> {
  const { data, error } = await backend.rpc('waves_find_person', {
    p_channel: channel,
    p_value: value,
  });
  if (error) throw new Error(error.message);
  const rows = (data ?? []) as FoundPerson[];
  return rows[0] ?? null;
}

/** How this account may be found, and what group-mates may read off it. */
export interface DiscoverySettings {
  discoverableByPhone: boolean;
  discoverableByEmail: boolean;
  /** `nobody` or `groups`. A constrained union, not a free string — the column
   *  has the same check, and the two must not be able to drift apart. */
  contactVisibility: 'nobody' | 'groups';
}

export const DEFAULT_DISCOVERY: DiscoverySettings = {
  discoverableByPhone: true,
  discoverableByEmail: true,
  contactVisibility: 'groups',
};

export async function fetchDiscoverySettings(profileId: string): Promise<DiscoverySettings> {
  const { data, error } = await accountDb(backend)
    .from('profiles')
    .select('discoverable_by_phone, discoverable_by_email, contact_visibility')
    .eq('id', profileId)
    .single();
  if (error) throw new Error(error.message);
  return {
    discoverableByPhone: data?.discoverable_by_phone ?? DEFAULT_DISCOVERY.discoverableByPhone,
    discoverableByEmail: data?.discoverable_by_email ?? DEFAULT_DISCOVERY.discoverableByEmail,
    // Anything the column somehow holds that is not one of the two known values
    // falls back to the stricter reading, never the more open one.
    contactVisibility: data?.contact_visibility === 'nobody' ? 'nobody' : 'groups',
  };
}

export async function saveDiscoverySettings(
  profileId: string,
  next: DiscoverySettings,
): Promise<void> {
  const { error } = await accountDb(backend)
    .from('profiles')
    .update({
      discoverable_by_phone: next.discoverableByPhone,
      discoverable_by_email: next.discoverableByEmail,
      contact_visibility: next.contactVisibility,
    })
    .eq('id', profileId);
  if (error) throw new Error(error.message);
}

// ─────────────────────────────────────────────── where the money went ──

/**
 * One spending total, as both the RPC and its local twin answer it.
 *
 * Re-exported from @waves/core rather than declared again: the twin lives there
 * now (the browser shows the same charts), and two copies of this shape is two
 * things to keep in step with one SQL function.
 */
export type { SpendingRow };

/**
 * Whatever the operator is currently saying — maintenance, an incident, an
 * announcement.
 *
 * Returned raw and `unknown`, not typed into a shape this function asserts. The
 * decision lives in `appState` from @waves/core, which treats every field as
 * suspect precisely because this is a network read from a server that may be
 * the thing having the bad day. A cast here would launder a malformed row into
 * something that looks trustworthy two files later.
 *
 * Signed out included, for the same reason as the release policy above: the
 * person watching a sign-in spin forever is exactly the person who should be
 * told the server is down.
 *
 * No time filter here, deliberately. Every window is applied once, by the pure
 * decider, against the device clock — which is the clock the sentence has to be
 * written in anyway ("maintenance starts in two hours" is a statement about the
 * reader's afternoon). Filtering here as well would mean two clocks deciding
 * the same question and disagreeing on a phone whose time is wrong. The newest
 * twenty is the whole payload: a table that ever holds more than that has a
 * housekeeping problem, not a delivery problem.
 */
export async function fetchAppNotices(): Promise<unknown[]> {
  const { data, error } = await accountDb(backend)
    .from('app_notices')
    .select('id, kind, starts_at, ends_at, visible_from, visible_until, platforms, countries, body')
    .order('visible_from', { ascending: false })
    .limit(20);
  if (error) throw new Error(error.message);
  return (data ?? []) as unknown[];
}

// ────────────────────────────────────────────────── promotions ──

/**
 * What `waves_redeem_promo` answers with.
 *
 * Every wrong code comes back as a verdict rather than an exception, because
 * each one is a different sentence to say to somebody — expired is not the same
 * as already used, and neither is a crash. The only thing that raises is being
 * signed out, which is a bug in the caller.
 */
export type PromoOutcome =
  | { ok: true; tier: string; days: number; until: string }
  | { ok: false; reason: 'UNKNOWN_CODE' | 'EXPIRED' | 'EXHAUSTED' | 'ALREADY_REDEEMED' };

/**
 * Redeem a promotion code.
 *
 * The grant itself is written by the function, not from here: `subscriptions`
 * is not writable by a client, and a paywall a client can insert its own row
 * into is a paywall with a door in the back.
 */
export async function redeemPromoCode(code: string): Promise<PromoOutcome> {
  const { data, error } = await accountDb(backend).rpc('waves_redeem_promo', { p_code: code });
  if (error) throw new Error(error.message);
  return data as PromoOutcome;
}

// ────────────────────────────────────── feedback, and leaving ──

/** A star rating is one of five whole values, or null when none was given. */
export type FeedbackRating = 1 | 2 | 3 | 4 | 5;

export async function submitFeedback(input: {
  message: string;
  kind: 'general' | 'bug' | 'idea';
  /** 1–5 where the person offered one; null when they wrote without rating. */
  rating: FeedbackRating | null;
  appVersion: string | null;
  platform: string;
  /**
   * What the message is about, from the card grid. The server filters this
   * against its own list, so a slug this build knows and the deployment does
   * not costs the topic, never the message.
   */
  topics: readonly string[];
}): Promise<void> {
  const { error } = await accountDb(backend).rpc('waves_submit_feedback', {
    p_message: input.message,
    p_kind: input.kind,
    p_rating: input.rating,
    p_app_version: input.appVersion,
    p_platform: input.platform,
    p_topics: [...input.topics],
  });
  if (error) throw new Error(error.message);
}

/** How many businesses this person is in, for the screen that deletes the account. */
export async function businessCount(profileId: string): Promise<number> {
  const { count, error } = await backend
    .from('group_members')
    .select('id', { count: 'exact', head: true })
    .eq('profile_id', profileId)
    .is('left_at', null);
  if (error) throw new Error(error.message);
  return count ?? 0;
}

/**
 * Erase the person, keep the ledger.
 *
 * Goes through the `account-delete` edge function rather than the RPC directly,
 * because the two halves of erasure need two different keys. The function runs
 * `waves_delete_my_account` as the caller — every membership becomes an unnamed
 * ghost, the profile and everything personal hanging off it is deleted — and
 * then removes the auth identity with the service key, which no client holds.
 * The RPC alone left an account that could still sign in to nothing; this does
 * not. The caller still signs out afterwards, and only after the data is gone.
 */
export async function deleteMyAccount(
  reason: string | null,
): Promise<{ memberships_anonymised?: number }> {
  const { data, error } = await backend.functions.invoke(SERVER_FUNCTIONS.accountDelete, {
    body: { reason },
  });
  if (error) throw new Error(await readFunctionError(error));
  return (data ?? {}) as { memberships_anonymised?: number };
}

/** The company id from a LAST_OWNER_COMPANY refusal, or null for any other error. */
export function lastOwnerCompany(caught: unknown): string | null {
  const message =
    typeof (caught as { message?: unknown } | null)?.message === 'string'
      ? (caught as { message: string }).message
      : '';
  return /LAST_OWNER_COMPANY:\s*([0-9a-f-]{36})/i.exec(message)?.[1] ?? null;
}

// ─────────────────────────────────────────────────────────────── devices ──

/**
 * Register (or refresh) this phone and learn where the account stands against
 * its device cap. The counting and the tier are the database's to decide — this
 * only reports the answer back up (`overLimit` drives the gate).
 */
export async function registerDevice(identity: DeviceIdentity): Promise<DeviceLimitStatus> {
  const { data, error } = await authedAccountRpc('waves_register_device', {
    p_device_id: identity.deviceId,
    p_label: identity.label,
    p_platform: identity.platform,
    p_app_version: identity.appVersion,
  });
  if (error) throw new Error(error.message);
  return data as DeviceLimitStatus;
}

/** The caller's devices seen in the last three months, newest first. */
export async function fetchDevices(): Promise<DeviceSession[]> {
  const { data, error } = await accountDb(backend).rpc('waves_list_devices');
  if (error) throw new Error(error.message);
  return (data ?? []) as DeviceSession[];
}

/**
 * Mark every other device revoked in the table. The caller pairs this with
 * `backend.auth.signOut({ scope: 'others' })`, which tears down the actual
 * sessions; doing both keeps the devices list honest about what just happened.
 */
export async function signOutOtherDevices(currentDeviceId: string, erase = false): Promise<number> {
  const { data, error } = await accountDb(backend).rpc('waves_sign_out_other_devices', {
    p_device_id: currentDeviceId,
    p_erase: erase,
  });
  if (error) throw new Error(error.message);
  return (data ?? 0) as number;
}

/**
 * The country codes an operator has switched off (`country_settings`, a
 * denylist set from the admin console). Anon-readable on purpose, so the
 * phone-entry picker can filter its list before there is ever a session.
 *
 * A missing table or any failure yields an empty list — the picker then offers
 * every market the app stocks, which is exactly the denylist's own default, so
 * a first-run project or an offline phone is never locked out of phone sign-in.
 */
export async function disabledCountries(): Promise<string[]> {
  const { data, error } = await accountDb(backend)
    .from('country_settings')
    .select('code')
    .eq('enabled', false);
  if (error) return [];
  return (data ?? []).map((row) => (row as { code: string }).code);
}

export async function setCompanyEmploymentType(
  groupId: string,
  input: { memberId: string; employmentType: string | null },
): Promise<void> {
  const { error } = await backend.rpc('waves_company_employment_type_set', {
    p_group_id: groupId,
    p_member_id: input.memberId,
    p_type: input.employmentType,
  });
  if (error) throw new Error(error.message);
}

export async function setCompanyEmployment(
  groupId: string,
  input: {
    memberId: string;
    employed: boolean;
    endedOn?: string | null;
    note?: string | null;
    clearEmployeeId?: boolean;
    newEmployeeId?: string;
    reason?: string | null;
  },
): Promise<void> {
  const { error } = await backend.rpc('waves_company_employment_set', {
    p_group_id: groupId,
    p_member_id: input.memberId,
    p_employed: input.employed,
    p_ended_on: input.endedOn ?? null,
    p_note: input.note?.trim().slice(0, 200) || null,
    p_clear_employee_id: input.clearEmployeeId ?? false,
    p_new_employee_id: input.newEmployeeId?.trim() || null,
    p_reason: input.reason ?? null,
  });
  if (error) throw new Error(error.message);
}
