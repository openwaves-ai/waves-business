/** The company bar on a tablet: the same destinations, down the leading side. */

import { I18nManager, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Text, useTheme, type PillTabItem } from '@waves/ui';

import { RAIL_WIDTH, railWidth } from '@/lib/tabletLayout';

export function SideRail({
  items,
  activeKey,
  onSelect,
}: {
  items: readonly PillTabItem[];
  activeKey: string;
  onSelect: (key: string) => void;
}) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const width = railWidth(insets, I18nManager.isRTL);
  return (
    <View
      style={{
        position: 'absolute',
        top: 0,
        bottom: 0,
        start: 0,
        width,
        paddingStart: width - RAIL_WIDTH,
        backgroundColor: theme.color.surface,
        borderEndWidth: 1,
        borderEndColor: theme.color.border,
      }}
    >
      <ScrollView
        accessibilityRole="tablist"
        contentContainerStyle={{
          paddingTop: insets.top + theme.spacing.lg,
          paddingBottom: insets.bottom + theme.spacing.lg,
          gap: theme.spacing.sm,
        }}
      >
        {items.map((item) => {
          const focused = item.key === activeKey;
          const color = focused ? theme.color.brand : theme.color.textMuted;
          return (
            <Pressable
              key={item.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={
                item.badge
                  ? `${item.accessibilityLabel ?? item.label}, ${item.badge}`
                  : (item.accessibilityLabel ?? item.label)
              }
              onPress={() => onSelect(item.key)}
              style={{
                alignItems: 'center',
                gap: theme.spacing.xs,
                minHeight: 64,
                justifyContent: 'center',
                marginHorizontal: theme.spacing.sm,
                borderRadius: theme.radius.md,
                backgroundColor: focused ? theme.color.brandSoft : 'transparent',
              }}
            >
              <View>
                {item.icon(color, focused)}
                {item.badge ? (
                  <View
                    style={{
                      position: 'absolute',
                      top: -6,
                      start: 16,
                      minWidth: 18,
                      paddingHorizontal: theme.spacing.xs,
                      borderRadius: 9,
                      backgroundColor: theme.color.brand,
                    }}
                  >
                    <Text variant="micro" align="center" style={{ color: theme.color.onBrand }}>
                      {item.badge > 99 ? '99+' : String(item.badge)}
                    </Text>
                  </View>
                ) : null}
              </View>
              <Text variant="caption" align="center" style={{ color }}>
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}
