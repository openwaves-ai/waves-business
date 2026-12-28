/**
 * The one card a save ends in: a green check with a small burst (played once, still
 * under Reduce Motion), an "Added" pill, the amount large with its pencil, and one
 * line under it ("Cleaning · Personal") beside the category tile. Whatever the
 * caller puts below follows.
 */

import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable } from 'react-native';

import { iconSize, Text, useTheme } from '@waves/ui';

/** A plain text button, 44 dp tall, for Undo and Add another; an optional icon leads it. */
export function TextAction({
  label,
  onPress,
  accessibilityLabel,
  disabled,
  muted,
  icon,
}: {
  label: string;
  onPress: () => void;
  accessibilityLabel?: string;
  disabled?: boolean;
  muted?: boolean;
  icon?: keyof typeof Ionicons.glyphMap;
}) {
  const theme = useTheme();
  const color = muted ? theme.color.textMuted : theme.color.brand;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 44,
        flexDirection: 'row',
        gap: theme.spacing.xs,
        paddingHorizontal: theme.spacing.md,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: disabled ? 0.5 : pressed ? 0.6 : 1,
      })}
    >
      {icon ? <Ionicons name={icon} size={iconSize.base} color={color} /> : null}
      <Text style={{ color, fontWeight: '700' }}>{label}</Text>
    </Pressable>
  );
}
