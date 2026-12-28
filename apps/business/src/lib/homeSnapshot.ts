/**
 * Home's last good frame, kept so a cold start paints at once and then updates
 * in place (stale-while-revalidate). Pure helpers only: the encrypted storage
 * lives in `homeSnapshotStore.ts`. Every figure is a string (bigints go through
 * JSON as text) and every row is keyed, so live data swaps in without a jump.
 */

/** One row of any Home list, as the shared row component draws it. */
export interface SnapRow {
  key: string;
  title: string;
  memberLabel: string;
  amountText: string;
  directionLabel: string;
  /** Ionicons name, for rows with a glyph instead of a group cover. */
  icon?: string;
  href?: string;
  tone?: string;
  /** Needs you: the action pill is the filled (pay) kind. */
  strong?: boolean;
  /** Group-only extras. */
  draftLabel?: string | null;
  coverEmoji?: string | null;
  coverColor?: string | null;
  groupType?: string | null;
  eventTemplate?: string | null;
  customTag?: string | null;
  balance?: string;
  currency?: string;
  statusLabel?: string;
  pendingLabel?: string | null;
  tag?: string | null;
  isDemo?: boolean;
  /** A pinned Family space (couple, home, pooled): drawn under its own heading. */
  family?: boolean;
}

export interface HomeSnapshot {
  v: 2;
  viewerId: string;
  headline: {
    currency: string;
    net: string;
    owed: string;
    owing: string;
    owedGroups: number;
    owingGroups: number;
  };
  needs: SnapRow[];
  needsTotal: number;
  comingUp: SnapRow[];
  personal: SnapRow | null;
  groups: SnapRow[];
  /** What the first frame reads from the mirror besides rows: company ids (cold-start space)
   *  and the Review count (tab badge), so neither pops in after hydration. */
  companyIds: string[];
  reviewCount: number;
}

/** Storage key; per account, so one account's frame is never read for another. */
export const snapshotKey = (viewerId: string): string => `home:snapshot:v2:${viewerId}`;

/** The v1 key, removed on sign-out wipe so nothing of it lingers. */
export const legacySnapshotKey = (viewerId: string): string => `home:snapshot:v1:${viewerId}`;
