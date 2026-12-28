import { useTheme } from '@waves/ui';

import { withAlpha } from '@/components/company/dashboard/overviewKit';

/** Small vector empty-state illustrations in the house violet palette (no image weight). */


/** The illustration palette, read from the lilac tint so it follows light/dark. */
export function useArt() {
  const theme = useTheme();
  const l = theme.tint.lilac;
  return {
    V1: l.bg,
    V2: withAlpha(l.ink, 0.3),
    V3: l.inkMuted,
    V4: l.ink,
    INK: theme.color.text,
    PAPER: theme.color.surface,
  };
}

export const BUILDING_ART =
  require('../../../../assets/images/company/hero-building.webp') as number;
