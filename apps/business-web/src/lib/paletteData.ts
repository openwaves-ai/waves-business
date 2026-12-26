import { groupLabel, GroupType, type GroupRow, type MemberRow } from '@waves/api-client';

import { waves } from '@/lib/waves';

export interface PaletteData {
  companies: { id: string; name: string; emoji: string | null }[];
}

interface Raw {
  profileId: string;
  groups: readonly GroupRow[];
  byGroup: ReadonlyMap<string, readonly MemberRow[]>;
}

/** Pure half of the loader: the businesses this person belongs to, never their Waves groups. */
export function buildPaletteData(raw: Raw): PaletteData {
  return {
    companies: raw.groups
      .filter((g) => g.type === GroupType.Company)
      .map((g) => ({
        id: g.id,
        name: groupLabel(g, [...(raw.byGroup.get(g.id) ?? [])], raw.profileId),
        emoji: g.cover_emoji ?? null,
      })),
  };
}

async function load(profileId: string): Promise<PaletteData> {
  const [groups, byGroup] = await Promise.all([waves.myGroups(), waves.membersByGroup()]);
  return buildPaletteData({ profileId, groups, byGroup });
}

let cached: { profileId: string; at: number; data: Promise<PaletteData> } | null = null;

/** One fetch per minute per account, shared by the rail and the palette. */
export function paletteData(profileId: string): Promise<PaletteData> {
  if (cached && cached.profileId === profileId && Date.now() - cached.at < 60_000) {
    return cached.data;
  }
  const data = load(profileId);
  cached = { profileId, at: Date.now(), data };
  data.catch(() => {
    if (cached?.data === data) cached = null;
  });
  return data;
}
