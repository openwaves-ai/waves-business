/**
 * The category, as a thing you can see and change.
 *
 * `CategoryBadge` is the tinted circle that stands in for an expense in a list
 * — a fork for dinner, an auto for the ride — which is worth more than the two
 * initials of a description at a glance. It renders a built-in from its id, or a
 * custom tag from the {label, icon, tint} snapshot carried on the expense
 * (`meta`), so a groupmate without the author's catalog still sees it.
 *
 * `CategoryPicker` is the row of chips under the description on the capture and
 * personal screens. It draws the person's whole catalog — built-ins plus their
 * own tags, in their chosen order — and ends with a "＋ New tag" chip. It is
 * pre-selected from what was typed (`guessCategory`), and the moment somebody
 * taps a chip themselves the guess stops overriding them.
 *
 * `CategoryRow` + `CategorySheet` are the same catalog said as a list instead:
 * a settings row that names the field and shows what is chosen, and the sheet
 * of options behind it. The group add-expense form folds its details into a
 * list of such rows, where a lane of chips read as a second form rather than as
 * one more setting with an answer.
 */

import Ionicons from '@expo/vector-icons/Ionicons';
import { View } from 'react-native';

import { guessIcon, resolveCategory, type CategoryMeta } from '@waves/core';
import { useTheme } from '@waves/ui';

/** A hex colour darkened a third, for an icon on a pale disc of the same hue. */
function shade(hex: string): string {
  const channel = (at: number) =>
    Math.round(parseInt(hex.slice(at, at + 2), 16) * 0.62)
      .toString(16)
      .padStart(2, '0');
  return `#${channel(1)}${channel(3)}${channel(5)}`;
}

export function CategoryBadge({
  category,
  meta,
  description,
  size = 42,
  shape = 'circle',
  accent,
  iconOverride,
}: {
  accent?: string;
  iconOverride?: string;
  category: string | null | undefined;
  /** The custom tag's denormalised display, when the value is a custom tag. */
  meta?: CategoryMeta | null;
  /** The expense's own words. When given, the badge draws the specific icon for
   *  what was typed (a coffee cup for a chai) and falls back to the category
   *  icon when nothing matches. Omit on aggregate badges (per-category rows in
   *  insights/budgets), where only the category itself is meaningful. Never
   *  overrides a custom tag's chosen icon. */
  description?: string | null;
  size?: number;
  shape?: 'circle' | 'square';
}) {
  const theme = useTheme();
  const resolved = resolveCategory(category, meta ?? null);
  const tint = theme.tint[resolved.tint];
  // A custom tag keeps the icon its author picked; only built-ins get the
  // description-specific refinement over their single category icon.
  const icon =
    iconOverride ?? (resolved.custom ? resolved.icon : (guessIcon(description) ?? resolved.icon));
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: shape === 'square' ? size * 0.3 : size / 2,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: accent ? `${accent}40` : tint.bg,
      }}
    >
      <Ionicons
        name={icon as keyof typeof Ionicons.glyphMap}
        size={Math.round(size * 0.5)}
        color={accent ? shade(accent) : tint.ink}
      />
    </View>
  );
}
