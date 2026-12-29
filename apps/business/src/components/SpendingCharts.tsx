/**
 * The three pictures on the Spending screen: the sparkline under the total, the
 * donut of where it went, and the month-by-month columns.
 *
 * All three draw figures they are handed — already one currency, already the
 * ledger's own totals — and only decide how they look. The arithmetic of
 * ticks, slices and curves is `lib/spendingChart`, where it is tested.
 */

import { useState } from 'react';
import { View, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from 'react-native-svg';

import { useTheme } from '@waves/ui';

import { smoothPath } from '@/lib/spendingChart';

/** A soft purple area under a smooth line; the last point wears a dot. */
export function Sparkline({ values, height = 64 }: { values: readonly number[]; height?: number }) {
  const theme = useTheme();
  const [width, setWidth] = useState(0);
  const onLayout = (event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width);
  const dot = 5;
  const largest = Math.max(...values, 1);
  const usable = height - dot * 2 - 4;
  const points =
    width > 0 && values.length > 1
      ? values.map((value, index) => ({
          x: dot + (index / (values.length - 1)) * (width - dot * 2),
          y: dot + 2 + usable - (value / largest) * usable,
        }))
      : [];
  const line = smoothPath(points, height);
  const last = points[points.length - 1];
  return (
    <View
      onLayout={onLayout}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ height }}
    >
      {last ? (
        <Svg width={width} height={height}>
          <Defs>
            <LinearGradient id="spark" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={theme.color.brand} stopOpacity={0.28} />
              <Stop offset="1" stopColor={theme.color.brand} stopOpacity={0} />
            </LinearGradient>
          </Defs>
          <Path
            d={`${line} L ${last.x} ${height} L ${points[0]!.x} ${height} Z`}
            fill="url(#spark)"
          />
          <Path
            d={line}
            stroke={theme.color.brand}
            strokeWidth={2}
            fill="none"
            strokeLinecap="round"
          />
          <Circle cx={last.x} cy={last.y} r={dot} fill={theme.color.brand} />
        </Svg>
      ) : null}
    </View>
  );
}
