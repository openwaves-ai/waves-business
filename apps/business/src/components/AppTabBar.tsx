/**
 * The company bar: Home, Team, Payments, Vendors, More.
 *
 * Rendered once at the root, over the whole navigation stack, so it stays put on every screen of
 * a company. It shows for an owner or manager inside their own company and hides on the full
 * screen forms and pickers (`resolveTabBar`), and stands down the side on a tablet (`SideRail`). The company list, settings and employees have none.
 */

import { useCallback, useEffect, useLayoutEffect, useMemo } from 'react';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useGlobalSearchParams, useSegments } from 'expo-router';
import { BackHandler, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BAR_HEIGHT, iconSize, PillTabBar, setTabBarAtSide, type PillTabItem } from '@waves/ui';

import { SideRail } from '@/components/SideRail';
import { UpdateBar } from '@/components/UpdateBar';
import { useStrings } from '@/i18n';
import { useAuth } from '@/lib/auth';
import {
  companyBackRoute,
  companyBarActiveKey,
  companyBarRoute,
  isCompanyBarRoot,
  isCompanyMode,
} from '@/lib/companyTab';
import { usePendingCount } from '@/lib/companyPending';
import { barMove } from '@/lib/householdTab';
import { router, runBarMove, setBackOverride } from '@/lib/navigation';
import { useReducedMotion } from '@/lib/reducedMotion';
import { installTabBack, type TabBackDeps } from '@/lib/tabBack';
import { resolveTabBar } from '@/lib/tabBar';
import { useTabBarSuppressed } from '@/lib/tabBarSuppress';
import { isTabletWindow } from '@/lib/tabletLayout';
import { useViewerCompanyIds, useViewerRole } from '@/lib/useCompanyTab';
import { useFollowSpace } from '@/lib/useSpaces';

const tabBackDeps: TabBackDeps = {
  setOverride: setBackOverride,
  addHardwareBack: (handler) => BackHandler.addEventListener('hardwareBackPress', handler),
};

export function AppTabBar() {
  const { t } = useStrings();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const { session } = useAuth();
  useFollowSpace();
  // Typed as a union of fixed-length tuples; read by position here, so widen it.
  const segments = useSegments() as readonly string[];
  const params = useGlobalSearchParams<{ id?: string }>();
  const groupId = segments[0] === 'group' && typeof params.id === 'string' ? params.id : null;
  const companyIds = useViewerCompanyIds();
  const role = useViewerRole(groupId);
  const company = isCompanyMode(segments, groupId, companyIds, role);
  const { hidden } = resolveTabBar(segments, !session);
  // A screen can ask the bar to stand down while it is on that screen (see `tabBarSuppress`).
  const suppressed = useTabBarSuppressed(segments.join('/'));
  const activeKey = companyBarActiveKey(segments);
  const pendingCount = usePendingCount(company ? groupId : null);

  const items = useMemo<PillTabItem[]>(() => {
    const item = (
      key: string,
      label: string,
      on: keyof typeof Ionicons.glyphMap,
      off: keyof typeof Ionicons.glyphMap,
      badge?: number,
    ): PillTabItem => ({
      key,
      label,
      badge: badge || undefined,
      icon: (color, focused) => (
        <Ionicons name={focused ? on : off} size={iconSize.lg} color={color} />
      ),
    });
    return [
      item('home', t.home, 'home', 'home-outline', pendingCount),
      item('team', t.company.barTeam, 'people-circle', 'people-circle-outline'),
      item('payments', t.company.tabPayments, 'cash', 'cash-outline'),
      item('vendors', t.companyVendors.title, 'storefront', 'storefront-outline'),
      item(
        'more',
        t.company.barMore,
        'ellipsis-horizontal-circle',
        'ellipsis-horizontal-circle-outline',
      ),
    ];
  }, [pendingCount, t.company, t.companyVendors.title, t.home]);

  const go = useCallback(
    (key: string): void => {
      if (!groupId || (key === activeKey && isCompanyBarRoot(segments))) return;
      // First hop pushes, siblings replace, Overview pops: the group root stays mounted.
      const href = companyBarRoute(groupId, key);
      runBarMove(barMove(segments, href), href as never);
    },
    [activeKey, groupId, segments],
  );

  // Back on a sub-tab goes to Overview, on Overview to the company list.
  const companyBack = company && groupId ? companyBackRoute(segments, groupId) : null;
  useEffect(
    () =>
      installTabBack(
        companyBack === null
          ? null
          : () => {
              // dismissTo pops, so the Overview slides out to the right like a Back.
              if (companyBack === '/') router.dismissTo('/');
              else runBarMove(barMove(segments, companyBack), companyBack as never);
            },
        tabBackDeps,
      ),
    [companyBack, segments],
  );

  const { width, height } = useWindowDimensions();
  const shown = company && !hidden && !suppressed;
  const rail = shown && isTabletWindow(width, height);
  // The page beside the rail makes room for it (`PageColumn`).
  useLayoutEffect(() => {
    setTabBarAtSide(rail);
    return () => setTabBarAtSide(false);
  }, [rail]);

  if (!shown) return null;
  if (rail) {
    return (
      <>
        <UpdateBar />
        <SideRail items={items} activeKey={activeKey} onSelect={go} />
      </>
    );
  }

  return (
    <>
      {/* The in-app update bar rides on the navigation. */}
      <UpdateBar />
      <View
        pointerEvents="box-none"
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          height: BAR_HEIGHT + insets.bottom + 16,
        }}
      >
        <PillTabBar items={items} activeKey={activeKey} onSelect={go} animated={!reduced} />
      </View>
    </>
  );
}
