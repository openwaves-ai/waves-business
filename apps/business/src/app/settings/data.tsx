/**
 * Your data: the door to a copy of everything held about you.
 *
 * Bringing records in happens inside a business (Import, in its own menu), which
 * is why there is no import row here: the ledger import at /settings/import makes
 * a shared group, and this app shows businesses only.
 */

import Ionicons from '@expo/vector-icons/Ionicons';
import { ScrollView, View } from 'react-native';

import { iconSize, useTabBarClearance, useTheme } from '@waves/ui';

import { ListRow, PlainHeader, RowTile, SectionHeader, StandardCard } from '@/components/standard';
import { LargeTitle, useCollapsingTitle } from '@/components/standard/CollapsingTitle';
import { useStrings } from '@/i18n';
import { router } from '@/lib/navigation';

export default function DataScreen() {
  const theme = useTheme();
  const clearance = useTabBarClearance();
  const [collapseRef, collapse] = useCollapsingTitle();
  const { t } = useStrings();

  return (
    <View style={{ flex: 1, backgroundColor: theme.color.bg }}>
      <PlainHeader title={t.yourData.title} collapse={collapse} />

      <ScrollView
        ref={collapseRef}
        scrollEventThrottle={16}
        style={{ flex: 1 }}
        contentContainerStyle={{
          paddingHorizontal: theme.spacing.lg,
          paddingBottom: clearance,
          gap: theme.spacing.xl,
        }}
        showsVerticalScrollIndicator={false}
      >
        <LargeTitle collapse={collapse} title={t.yourData.title} />
        {/* Export section */}
        <View style={{ gap: theme.spacing.sm }}>
          <SectionHeader title={t.yourData.exportSection} />
          <StandardCard style={{ paddingVertical: theme.spacing.sm }}>
            <ListRow
              leading={
                <RowTile tint={theme.color.brandSoft}>
                  <Ionicons name="download-outline" size={iconSize.lg} color={theme.color.brand} />
                </RowTile>
              }
              title={t.exportData.title}
              subtitle={t.yourData.exportHint}
              subtitleLines={3}
              onPress={() => router.push('/settings/export')}
            />
            <ListRow
              leading={
                <RowTile tint={theme.color.brandSoft}>
                  <Ionicons name="time-outline" size={iconSize.lg} color={theme.color.brand} />
                </RowTile>
              }
              title={t.pendingChanges.row}
              onPress={() => router.push('/settings/pending-changes')}
            />
          </StandardCard>
        </View>
      </ScrollView>
    </View>
  );
}
