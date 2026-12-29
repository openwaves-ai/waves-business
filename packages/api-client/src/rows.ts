/**
 * The fuller rows the web dashboard reads.
 *
 * The guest link view (`types.ts`) asks for one group and a fraction of its
 * columns. The signed-in web client is the whole app in a browser: it lists
 * every group, totals balances across them, and shows a cross-group activity
 * feed. These row shapes mirror the mobile app's (`apps/mobile/src/data/types`)
 * so the two clients read the same columns and cannot disagree about a name or
 * a number.
 */

import type { GroupUnits, NotificationPrefs, RailId } from '@waves/core';

export enum GroupType {
  Trip = 'trip',
  Home = 'home',
  Event = 'event',
  /** Added with the Friends tab (#347); the database enum has carried it since. */
  Friends = 'friends',
  Other = 'other',
  /** A business space (employees, advances, wages); the web hands these to /c/[groupId]. */
  Company = 'company',
}

export interface GroupRow {
  id: string;
  name: string | null;
  type: GroupType;
  country_code: string | null;
  default_currency: string;
  simplify_debts: boolean;
  /** Foreign bills with a stored rate count in `default_currency` (ADR-003
   *  amendment). Optional: absent from a read that did not select it. */
  convert_to_group_currency?: boolean;
  cover_emoji: string | null;
  /** Families (`groups.units`); null when the group has none. */
  units?: GroupUnits | null;
  photo_path: string | null;
  /** Member-typed short tag; null when unset. Optional: narrow selects omit it. */
  custom_tag?: string | null;
  description?: string | null;
  /** Event template id (`EventTemplateId`); null when none. */
  event_template?: string | null;
  /** `split` or `pool`; a missing value reads as split. */
  ledger_mode?: string | null;
  /** Per-category trip caps keyed by category id; minor units as strings. */
  category_budgets?: Record<string, { amountMinor: string; currency: string }> | null;
  /** Palette key (`GROUP_COVER_COLORS`) behind the group's icon; null is the app's default. Optional: narrow selects omit it. */
  cover_color?: string | null;
  start_date: string | null;
  end_date: string | null;
  /** The trip is on ITS day, not the reader's — the planner compares dates in this zone. */
  time_zone: string;
  /**
   * The trip's overall cap, in minor units. Null is unset, which is not the
   * same as a cap of zero and must not draw a bar.
   */
  budget_minor: string | null;
  budget_currency: string | null;
  archived_at: string | null;
  created_at: string;
  /**
   * The row's revision. A trigger bumps it on every write to the group, which
   * makes it the thing a form can hold on to and hand back — see
   * `updateGroup`'s `ifUpdatedSeq`.
   */
  updated_seq: number;
}

export interface MemberRow {
  id: string;
  group_id: string;
  profile_id: string | null;
  ghost_name: string | null;
  role?: 'admin' | 'member';
  /** The UPI-shaped fields. Superseded by the rail pair; still read as a fallback. */
  vpa?: string | null;
  /** Which rail this person is paid on here — a `RailId` from `@waves/core`. */
  payment_rail?: string | null;
  payment_handle?: string | null;
  left_at: string | null;
  profile?: {
    id: string;
    display_name: string | null;
    avatar_url: string | null;
    default_vpa?: string | null;
    payment_rail?: string | null;
    payment_handle?: string | null;
  } | null;
}

export interface ActivityActor {
  id: string;
  profile_id: string | null;
  ghost_name: string | null;
  profile: { display_name: string | null } | null;
}

export interface ActivityGroup {
  id: string;
  name: string | null;
  cover_emoji: string | null;
}

export interface ActivityRow {
  id: string;
  group_id: string;
  actor_member_id: string | null;
  actor?: ActivityActor | null;
  verb: string;
  object_type: string;
  object_id: string | null;
  payload: Record<string, unknown>;
  created_at: string;
  /** Present only on the cross-group feed. */
  group?: ActivityGroup | null;
}

/**
 * A kept bill (E2). One per expense at most, group-readable: the receipt for a
 * bill everybody is paying a share of is not a private document.
 *
 * `storage_path` is a key inside a private bucket and is never a URL — see
 * `imageUrl`, which resolves it to a short-lived signed one.
 */
export interface Receipt {
  id: string;
  group_id: string;
  storage_path: string | null;
  created_at: string | null;
}

/** Display name for a member, real or ghost — "You" when it is the reader. */
export function memberName(member: MemberRow, myProfileId?: string | null): string {
  if (member.profile_id && member.profile_id === myProfileId) return 'You';
  return member.profile?.display_name ?? member.ghost_name ?? 'Someone';
}

/** "Ravi", or "You" when it was the reader; "Someone" when the actor has left. */
export function actorName(
  actor: ActivityActor | null | undefined,
  myProfileId: string | null,
): string {
  if (!actor) return 'Someone';
  if (myProfileId && actor.profile_id === myProfileId) return 'You';
  return actor.profile?.display_name ?? actor.ghost_name ?? 'Someone';
}

/**
 * What to call a group that has no name: the people are the label.
 * "You, Priya and Ravi" beats "Untitled group" for the same reason a photo of
 * your friends beats a filename — you recognise it without reading it.
 */
export function groupLabel(
  group: Pick<GroupRow, 'name'> | null | undefined,
  members: readonly MemberRow[] = [],
  myProfileId?: string | null,
): string {
  const named = group?.name?.trim();
  if (named) return named;

  const others = members
    .filter((member) => !member.left_at)
    .filter((member) => !(member.profile_id && member.profile_id === myProfileId))
    .map((member) => memberName(member, myProfileId));

  if (others.length === 0) return 'New group';
  if (others.length === 1) return `You and ${others[0]}`;
  if (others.length === 2) return `You, ${others[0]} and ${others[1]}`;
  return `You, ${others[0]} and ${others.length - 1} others`;
}

/**
 * The signed-in person's own row, as the settings screens edit it.
 *
 * `notification_prefs` is JSON rather than columns because the set of things
 * worth being told about changes with the product, and a migration per switch
 * would be a migration per idea.
 */
export interface ProfileRow {
  id: string;
  display_name: string;
  avatar_url: string | null;
  /**
   * How this person is paid: a `RailId` from @waves/core, and a handle on it.
   * Narrower than the column, deliberately — the database accepts only the
   * rails the enum names, so a typo like `'bitcoin'` should fail here rather
   * than on the way to a constraint.
   */
  payment_rail: RailId | null;
  payment_handle: string | null;
  /** The UPI-shaped field this predates the rail pair; still read as a fallback. */
  default_vpa: string | null;
  /** ISO-3166 alpha-2 — seeds a new group's country and its currency. */
  country_code: string | null;
  /**
   * One free-text postal address, never posted to and kept for the person's own
   * records. The column has existed since the app asked for it and the export
   * function has always carried it; the browser could neither read nor write it
   * until now, which made the account page on web a narrower account than the
   * one on the phone.
   */
  address: string | null;
  default_currency: string;
  locale: string;
  notification_prefs?: NotificationPrefs | null;
}

/**
 * Re-exported so a caller holding a `ProfileRow` does not have to know that the
 * shape lives in `@waves/core`. One definition, three consumers — see the note
 * on the source for why it moved there.
 */
export { DEFAULT_NOTIFICATION_PREFS, type NotificationPrefs } from '@waves/core';

/** A file the server built for somebody to take their ledger away (ADR-012). */
export interface ExportResult {
  filename: string;
  contentType: string;
  content: string;
  /** 'base64' when `content` is binary (PDF); text formats omit it. */
  encoding?: 'utf8' | 'base64';
}

/** How findable somebody is, and how much of them their groups can see. */
export interface DiscoverySettings {
  discoverableByPhone: boolean;
  discoverableByEmail: boolean;
  /**
   * `nobody` or `groups`. A constrained union, not a free string — the column
   * carries the same check, and the two must not be able to drift apart.
   */
  contactVisibility: 'nobody' | 'groups';
}

/** What an account starts as: findable, and visible to the groups it is in. */
export const DEFAULT_DISCOVERY: DiscoverySettings = {
  discoverableByPhone: true,
  discoverableByEmail: true,
  contactVisibility: 'groups',
};

/**
 * Read the stored visibility, erring towards the stricter answer.
 *
 * Anything the column somehow holds that is not one of the two known values
 * reads as `nobody`, never as `groups`. A privacy setting that fails open is not
 * a privacy setting, and "the check constraint prevents it" is an argument about
 * the database that this client cannot make on its own behalf.
 */
export function readContactVisibility(value: string | null | undefined): 'nobody' | 'groups' {
  return value === 'groups' ? 'groups' : 'nobody';
}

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
 * A star, where somebody offered one.
 *
 * Narrow rather than `number` because the column carries a 1–5 check
 * constraint, and a range the type system already refuses cannot be sent by
 * accident from a control that miscounts.
 */
export type FeedbackRating = 1 | 2 | 3 | 4 | 5;

/** What somebody is saying, and which queue it belongs in. */
export interface FeedbackInput {
  message: string;
  kind: 'general' | 'bug' | 'idea';
  /** 1–5 where they offered one; null when they wrote without rating. */
  rating: FeedbackRating | null;
  /** The build they were on, or null where the deployment does not say. */
  appVersion: string | null;
  platform: string;
}

/**
 * A person found by an exact email address or phone number.
 *
 * `already_shared` decides what the next step is: somebody you already split
 * with has a page of balances to open, and somebody you do not is an invitation
 * waiting to happen.
 */
export interface FoundPerson {
  profile_id: string;
  display_name: string;
  avatar_url: string | null;
  already_shared: boolean;
}
