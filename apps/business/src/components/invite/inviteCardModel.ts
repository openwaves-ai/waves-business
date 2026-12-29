import type Ionicons from '@expo/vector-icons/Ionicons';

import { GroupType } from '@/data/types';

/** The glyph for the round badge, by group type (same set the new-group screen uses). */
export const TYPE_ICON: Record<string, keyof typeof Ionicons.glyphMap> = {
  [GroupType.Trip]: 'airplane',
  [GroupType.Home]: 'home',
  [GroupType.Event]: 'people',
  [GroupType.Friends]: 'people',
};
