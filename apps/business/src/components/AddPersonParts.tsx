/** The pieces of the add-a-person forms: a tile per way in, a bordered field and its helper line. */
import type { ReactNode } from 'react';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, View } from 'react-native';

import { directionalIcon, iconSize, Row, Text, useTheme } from '@waves/ui';

/**
 * One of the ways in, as a tile rather than a line of text.
 *
 * Half the width each and the same weight as each other, because they are two
 * answers to one question and neither is the recommended one — which is the
 * shape the reference boards all use for this row. A glyph over a label, so the
 * pair reads as a choice at a glance instead of two sentences to compare.
 */
export function AddTile({
  icon,
  label,
  body,
  onPress,
  tone,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  body: string;
  onPress: () => void;
  tone: 'violet' | 'blue';
}) {
  const theme = useTheme();
  const blue = tone === 'blue' && theme.scheme !== 'dark';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}, ${body}`}
      onPress={onPress}
      style={({ pressed }) => ({
        flex: 1,
        gap: 2,
        padding: 10,
        borderRadius: theme.radius.lg,
        backgroundColor: blue ? theme.tint.sky.bg : theme.color.brandSoft,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <Row style={{ justifyContent: 'space-between' }}>
        <View
          style={{
            width: 28,
            height: 28,
            borderRadius: 14,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: theme.color.surface,
          }}
        >
          <Ionicons
            name={icon}
            size={iconSize.md}
            color={blue ? theme.tint.sky.ink : theme.color.brand}
          />
        </View>
        <View
          style={{
            width: 20,
            height: 20,
            borderRadius: 10,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: theme.color.surface,
          }}
        >
          <Ionicons
            name={directionalIcon('chevron-forward')}
            size={12}
            color={blue ? theme.tint.sky.ink : theme.color.brand}
          />
        </View>
      </Row>
      <Text variant="body" style={{ fontWeight: '700', fontSize: 14 }}>
        {label}
      </Text>
      <Text variant="micro" tone="muted" numberOfLines={2} style={{ fontSize: 12, lineHeight: 15 }}>
        {body}
      </Text>
    </Pressable>
  );
}

/** A bordered input row with a leading glyph. */
export function Field({
  icon,
  children,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  children: ReactNode;
}) {
  const theme = useTheme();
  return (
    <Row
      style={{
        alignItems: 'center',
        gap: theme.spacing.sm,
        height: 44,
        borderWidth: 1,
        borderColor: theme.color.border,
        borderRadius: theme.radius.lg,
        paddingHorizontal: theme.spacing.md,
      }}
    >
      <Ionicons name={icon} size={iconSize.md} color={theme.color.textMuted} />
      {children}
    </Row>
  );
}

/** A muted helper line under a field, inset to line up with the text. */
export function Helper({ children }: { children: ReactNode }) {
  return (
    <Text variant="micro" tone="muted" style={{ marginTop: -4, marginStart: 36, fontSize: 12 }}>
      {children}
    </Text>
  );
}
