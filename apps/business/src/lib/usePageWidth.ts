/** The width a page really has: the window, less the tablet's side bar, up to the page's limit. */

import { I18nManager, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTabBarAtSide } from '@waves/ui';

import { isTabletWindow, PAGE_MAX_WIDTH, railWidth } from '@/lib/tabletLayout';

export function usePageWidth(): number {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const rail = useTabBarAtSide();
  if (!isTabletWindow(width, height)) return width;
  return Math.min(width - (rail ? railWidth(insets, I18nManager.isRTL) : 0), PAGE_MAX_WIDTH);
}
