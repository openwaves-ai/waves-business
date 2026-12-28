/**
 * Screen-shaped placeholders.
 *
 * The rule these follow: a skeleton is only worth showing where the person
 * would otherwise wait looking at nothing, and it should be the shape of what
 * is coming so the swap to real content is a fill, not a jump. A spinner in the
 * middle of a blank screen answers "is it working"; a skeleton answers "what is
 * loading", which on a screen full of a person's money is the better answer.
 *
 * These are not used for the few-millisecond flash while the local mirror
 * hydrates on a warm screen — a placeholder that appears and vanishes inside a
 * frame is worse than the content simply being there. They are for the cold
 * launch, where the whole shell is empty, and for the screens that genuinely
 * wait on the network: the inbox, spending, plan and receipt screens.
 *
 * The `Skeleton` primitive pulses on its own — that is its default.
 */

import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';

import { Card, Row, Screen, Skeleton, useTheme } from '@waves/ui';

import { useStrings } from '@/i18n';
import { useCrossfade } from '@/lib/anim';

/** Marks a subtree as one loading region a screen reader announces once, not row by row. */
function LoadingRegion({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  const { t } = useStrings();
  return (
    <View
      accessible
      accessibilityLabel={t.common.loading}
      accessibilityRole="progressbar"
      style={style}
    >
      {children}
    </View>
  );
}

/** One list row: a round avatar, a title line, a shorter subtitle, an amount on the end. */
export function SkeletonRow({ trailing = true }: { trailing?: boolean }) {
  const theme = useTheme();
  return (
    <Row style={{ gap: theme.spacing.md, paddingVertical: theme.spacing.md }}>
      <Skeleton width={44} height={44} radius={theme.radius.pill} />
      <View style={{ flex: 1, gap: theme.spacing.sm }}>
        <Skeleton width="55%" height={15} />
        <Skeleton width="32%" height={12} />
      </View>
      {trailing ? <Skeleton width={64} height={18} /> : null}
    </Row>
  );
}

/** A card of rows with hairlines between them, the way the real lists are drawn. */
export function SkeletonList({ rows = 4, trailing = true }: { rows?: number; trailing?: boolean }) {
  const theme = useTheme();
  return (
    <Card padded={false} style={{ paddingHorizontal: theme.spacing.lg }}>
      {Array.from({ length: rows }, (_, index) => (
        <View key={index}>
          <SkeletonRow trailing={trailing} />
          {index < rows - 1 ? (
            <View style={{ height: 1, backgroundColor: theme.color.border }} />
          ) : null}
        </View>
      ))}
    </Card>
  );
}

/** Header block used by the tabs: an avatar, a greeting line, a name. */
function SkeletonHeader() {
  const theme = useTheme();
  return (
    <Row style={{ paddingTop: theme.spacing.md, gap: theme.spacing.md }}>
      <Skeleton width={46} height={46} radius={theme.radius.pill} />
      <View style={{ flex: 1, gap: theme.spacing.sm }}>
        <Skeleton width="30%" height={12} />
        <Skeleton width="50%" height={18} />
      </View>
      <Skeleton width={40} height={40} radius={theme.radius.pill} />
    </Row>
  );
}

/** The home tab: header, the big balance panel, a groups list. */
export function HomeSkeleton() {
  const theme = useTheme();
  return (
    <Screen>
      <LoadingRegion
        style={{
          flex: 1,
          paddingHorizontal: theme.spacing.xl,
          gap: theme.spacing.xl,
        }}
      >
        <SkeletonHeader />
        <Skeleton width="100%" height={196} radius={theme.radius.md} />
        <View style={{ gap: theme.spacing.md }}>
          <Skeleton width="40%" height={18} />
          <SkeletonList rows={3} />
        </View>
      </LoadingRegion>
    </Screen>
  );
}

/** A group: header, balance card, and the expense list. */
export function GroupSkeleton() {
  const theme = useTheme();
  return (
    <Screen>
      <LoadingRegion
        style={{
          flex: 1,
          paddingHorizontal: theme.spacing.xl,
          gap: theme.spacing.xl,
        }}
      >
        <SkeletonHeader />
        <Skeleton width="100%" height={150} radius={theme.radius.md} />
        <Row style={{ gap: theme.spacing.sm }}>
          <Skeleton width={110} height={40} radius={theme.radius.pill} />
          <Skeleton width={110} height={40} radius={theme.radius.pill} />
        </Row>
        <SkeletonList rows={4} />
      </LoadingRegion>
    </Screen>
  );
}

/**
 * The Home skeleton laid over a screen while it waits (`covering`), dissolving in 180 ms when it
 * is done and then unmounting, so it never leaves a pulsing skeleton running under the content.
 */
export function SkeletonCover({ covering }: { covering: boolean }) {
  const theme = useTheme();
  const { fromStyle } = useCrossfade(!covering);
  const [gone, setGone] = useState(!covering);
  if (covering && gone) setGone(false);
  useEffect(() => {
    if (covering) return;
    const id = setTimeout(() => setGone(true), 260);
    return () => clearTimeout(id);
  }, [covering]);
  if (gone) return null;
  return (
    <Animated.View
      pointerEvents={covering ? 'auto' : 'none'}
      style={[StyleSheet.absoluteFill, { backgroundColor: theme.color.bg }, fromStyle]}
    >
      <HomeSkeleton />
    </Animated.View>
  );
}
