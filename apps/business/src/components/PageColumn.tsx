/**
 * Holds the navigation stack: the whole window on a phone, a centred column beside the side bar
 * on a tablet. The same two views either way, so turning a tablet never rebuilds the stack.
 */

import type { ReactNode } from 'react';
import { useSegments } from 'expo-router';
import { I18nManager, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTabBarAtSide, useTheme } from '@waves/ui';

import { pageMaxWidth, railWidth } from '@/lib/tabletLayout';

export function PageColumn({ children }: { children: ReactNode }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const rail = useTabBarAtSide();
  const segments = useSegments() as readonly string[];
  return (
    <View
      style={{
        flex: 1,
        backgroundColor: theme.color.bg,
        paddingStart: rail ? railWidth(insets, I18nManager.isRTL) : 0,
      }}
    >
      <View
        style={{
          flex: 1,
          width: '100%',
          maxWidth: pageMaxWidth(width, height, segments),
          alignSelf: 'center',
        }}
      >
        {children}
      </View>
    </View>
  );
}
