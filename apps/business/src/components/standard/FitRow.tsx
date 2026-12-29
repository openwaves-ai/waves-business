import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { useWindowDimensions, View, type LayoutChangeEvent, type ViewStyle } from 'react-native';

import { buttonsPerRow, sideFits } from '@/lib/fitRow';

/**
 * A text with a chip or a control at its end. When the end piece leaves the text less than `room`,
 * it goes on its own line under it. Both widths are measured. Use it for every name with a status
 * beside it: the status is two or three times as wide in Tamil as in English.
 */
export function FitRow({
  children,
  side,
  room,
  gap = 10,
  stackGap = 6,
  align = 'center',
  sideAlign = 'flex-start',
  grow = true,
  stacked: forced = false,
  style,
}: {
  children: ReactNode;
  side: ReactNode;
  /** The least width for the text, at normal text size: see `textRoom`. */
  room: number;
  gap?: number;
  stackGap?: number;
  align?: ViewStyle['alignItems'];
  /** Where the end piece sits once it is on its own line. */
  sideAlign?: 'flex-start' | 'flex-end';
  /** False keeps the end piece right behind a short text instead of at the end of the row. */
  grow?: boolean;
  /** Always on its own line. */
  stacked?: boolean;
  style?: ViewStyle;
}) {
  const { fontScale } = useWindowDimensions();
  const [row, setRow] = useState(0);
  const [sideWidth, setSideWidth] = useState(0);
  const has = side !== null && side !== undefined && side !== false;
  const stacked = has && (forced || !sideFits({ row, side: sideWidth, gap, room, fontScale }));
  return (
    <View
      onLayout={(e) => setRow(e.nativeEvent.layout.width)}
      style={[
        { minWidth: 0 },
        stacked
          ? { flexDirection: 'column', alignItems: 'stretch', gap: stackGap }
          : { flexDirection: 'row', alignItems: align, gap },
        style,
      ]}
    >
      <View
        style={
          stacked
            ? { minWidth: 0 }
            : { flexGrow: grow ? 1 : 0, flexShrink: 1, flexBasis: grow ? 0 : 'auto', minWidth: 0 }
        }
      >
        {children}
      </View>
      {has ? (
        // Never squeezed, so its measured width is what it wants, beside the text or under it.
        <View
          onLayout={(e) => setSideWidth(e.nativeEvent.layout.width)}
          style={{
            flexShrink: 0,
            maxWidth: '100%',
            ...(stacked ? { alignSelf: sideAlign } : null),
          }}
        >
          {side}
        </View>
      ) : null}
    </View>
  );
}

interface FitButtonsValue {
  readonly width: number | undefined;
  readonly report: (id: string, need: number | null) => void;
}
const FitButtonsContext = createContext<FitButtonsValue | null>(null);

/** Equal buttons side by side, as many to a line as their labels allow. Its buttons call `useFitButton`. */
export function FitButtons({ children, gap }: { children: ReactNode; gap: number }) {
  const [row, setRow] = useState(0);
  const [needs, setNeeds] = useState<Readonly<Record<string, number>>>({});
  const report = useCallback((id: string, need: number | null) => {
    setNeeds((prev) => {
      if (need === null) {
        return Object.fromEntries(Object.entries(prev).filter(([key]) => key !== id));
      }
      // Only upwards: the first measure is of the whole label, a later one may be of a cut label.
      return need <= (prev[id] ?? -1) ? prev : { ...prev, [id]: need };
    });
  }, []);
  const per = buttonsPerRow(row, Object.values(needs), gap);
  // Rounded down, so the shares of a line never add up to more than the line.
  const width = row > 0 ? Math.floor((row - gap * (per - 1)) / per) : undefined;
  const value = useMemo(() => ({ width, report }), [width, report]);
  return (
    <FitButtonsContext.Provider value={value}>
      <View
        onLayout={(e) => setRow(e.nativeEvent.layout.width)}
        style={per === 1 ? { gap } : { flexDirection: 'row', flexWrap: 'wrap', gap }}
      >
        {children}
      </View>
    </FitButtonsContext.Provider>
  );
}

/**
 * For a button inside `FitButtons`: its width, and what to put on the label's `onLayout`. `extra`
 * is everything beside the label (padding, icon, gap); the label itself must not shrink.
 */
export function useFitButton(
  label: string,
  extra: number,
): {
  width: number | undefined;
  onLabelLayout: (e: LayoutChangeEvent) => void;
} {
  const { fontScale } = useWindowDimensions();
  // Another label or text size is measured afresh.
  const id = `${useId()} ${fontScale} ${label}`;
  const context = useContext(FitButtonsContext);
  const report = context?.report;
  // Counted from the start, so the first line is already shared by every button.
  useEffect(() => {
    report?.(id, 0);
    return () => report?.(id, null);
  }, [id, report]);
  const onLabelLayout = useCallback(
    (e: LayoutChangeEvent) => report?.(id, Math.ceil(e.nativeEvent.layout.width + extra)),
    [id, report, extra],
  );
  return { width: context?.width, onLabelLayout };
}
