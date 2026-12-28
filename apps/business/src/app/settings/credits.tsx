import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Pressable, ScrollView, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import type { PurchasesStoreProduct } from 'react-native-purchases';
import { Button, iconSize, Row, Sheet, Text, useTheme } from '@waves/ui';
import {
  ListRow,
  RowTile,
  ScenicBody,
  PlainHeader,
  SectionHeader,
  StandardCard,
} from '@/components/standard';
import { LargeTitle, useCollapsingTitle } from '@/components/standard/CollapsingTitle';
import { plural, useStrings } from '@/i18n';
import { useViewerId } from '@/lib/auth';
import { queryCredits, readCredits } from '@/lib/adCredits';
import { useBottomClearance } from '@/lib/clearance';
import { buyCreditPack, loadCreditPacks, purchasesAvailable } from '@/lib/purchases';
import { useEntitlement } from '@/lib/useEntitlement';
import { router } from '@/lib/navigation';

const USES = [{ kind: 'voice', icon: 'mic-outline', sub: 'voiceSub', tint: 'lilac' }] as const;

export default function CreditsScreen() {
  const [collapseRef, collapse] = useCollapsingTitle();
  const theme = useTheme();
  const c = theme.color;
  const clearance = useBottomClearance();
  const { t, locale } = useStrings();
  const viewerId = useViewerId();
  const { isPaid } = useEntitlement();
  const wallet = useQuery({
    queryKey: ['credits', viewerId],
    queryFn: queryCredits,
    enabled: !!viewerId,
    refetchInterval: 30000,
  });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [help, setHelp] = useState(false);
  const [packs, setPacks] = useState<PurchasesStoreProduct[]>([]);
  const s = wallet.data;
  const free = !isPaid;

  useEffect(() => {
    if (!free || !purchasesAvailable()) return;
    let live = true;
    void loadCreditPacks().then((found) => live && setPacks(found));
    return () => {
      live = false;
    };
  }, [free]);

  const buy = async (pack: PurchasesStoreProduct) => {
    if (busy) return;
    setBusy(true);
    try {
      if ((await buyCreditPack(pack)) === 'pending') setMessage(t.paywall.purchasePending);
      else setMessage(plural(locale, (await readCredits())?.credits ?? 0, t.credits.balance));
      await wallet.refetch();
    } catch {
      setMessage(t.paywall.genericError);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <PlainHeader
        title={t.credits.title}
        trailing={
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t.credits.help}
            onPress={() => setHelp(true)}
            hitSlop={8}
          >
            <Ionicons name="help-circle-outline" size={iconSize.lg} color={c.text} />
          </Pressable>
        }
        collapse={collapse}
      />
      <ScrollView
        ref={collapseRef}
        scrollEventThrottle={16}
        contentContainerStyle={{ paddingBottom: clearance }}
        showsVerticalScrollIndicator={false}
      >
        <LargeTitle collapse={collapse} title={t.credits.title} padded />
        <ScenicBody>
          {free ? (
            <>
              {wallet.isError && !s ? (
                <StandardCard style={{ gap: theme.spacing.sm }}>
                  <Text variant="caption" tone="muted">
                    {t.loadErrorBody}
                  </Text>
                  <Button
                    label={t.retry}
                    variant="secondary"
                    onPress={() => void wallet.refetch()}
                  />
                </StandardCard>
              ) : null}
              <StandardCard style={{ gap: theme.spacing.xs }}>
                <Text variant="caption" tone="muted">
                  {t.credits.yourCredits}
                </Text>
                <Text style={{ fontSize: 34, lineHeight: 40, fontWeight: '800' }} tabular>
                  {s?.credits ?? '–'}
                </Text>
                <Text variant="caption" tone="muted">
                  {t.credits.yourCreditsHint}
                </Text>
              </StandardCard>

              <Pressable
                accessibilityRole="button"
                onPress={() => router.push('/settings/upgrade')}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: theme.spacing.sm,
                  minHeight: 64,
                  padding: theme.spacing.md,
                  borderRadius: theme.radius.xl,
                  backgroundColor: c.brandSoft,
                }}
              >
                <Ionicons name="ribbon-outline" size={iconSize.lg} color={c.brand} />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontWeight: '700' }} numberOfLines={1}>
                    {t.credits.getPro}
                  </Text>
                  <Text variant="micro" tone="muted" numberOfLines={2}>
                    {t.credits.proSub}
                  </Text>
                </View>
              </Pressable>
              {message ? <Text variant="caption">{message}</Text> : null}

              {s ? (
                <StandardCard>
                  <SectionHeader
                    title={t.credits.howUsed}
                    action={{ label: t.credits.learnMore, onPress: () => setHelp(true) }}
                  />
                  {USES.map(({ kind, icon, sub, tint }, i) => (
                    <ListRow
                      key={kind}
                      divider={i < USES.length - 1}
                      leading={
                        <RowTile tint={theme.tint[tint].bg}>
                          <Ionicons name={icon} size={iconSize.md} color={theme.tint[tint].ink} />
                        </RowTile>
                      }
                      title={t.credits[kind]}
                      subtitle={t.credits[sub]}
                      amount={plural(locale, s.costs[kind], t.credits.price)}
                    />
                  ))}
                </StandardCard>
              ) : null}

              {packs.length > 0 ? (
                <View style={{ gap: theme.spacing.md }}>
                  <SectionHeader title={t.credits.buyTitle} />
                  <Row style={{ gap: theme.spacing.sm }}>
                    {packs.map((pack) => {
                      const n = Number(pack.identifier.split(':')[0]?.split('_')[1]);
                      if (!Number.isFinite(n)) return null;
                      const popular = n === 200;
                      return (
                        <StandardCard
                          key={pack.identifier}
                          style={{
                            flex: 1,
                            alignItems: 'center',
                            gap: theme.spacing.xs,
                            padding: theme.spacing.md,
                          }}
                        >
                          {popular ? (
                            <Text variant="micro" style={{ color: c.brand, fontWeight: '700' }}>
                              {t.credits.popular}
                            </Text>
                          ) : null}
                          <Text style={{ fontWeight: '700' }}>
                            {plural(locale, n, t.credits.price)}
                          </Text>
                          <Text tabular>{pack.priceString}</Text>
                          <Button
                            label={t.credits.buy}
                            variant={popular ? 'primary' : 'secondary'}
                            disabled={busy}
                            onPress={() => void buy(pack)}
                          />
                        </StandardCard>
                      );
                    })}
                  </Row>
                </View>
              ) : null}

              <Row
                style={{
                  alignItems: 'center',
                  gap: theme.spacing.md,
                  padding: theme.spacing.md,
                  borderRadius: theme.radius.xl,
                  backgroundColor: c.brandSoft,
                }}
              >
                <Ionicons name="infinite" size={iconSize.lg} color={c.brand} />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontWeight: '700' }}>{t.credits.neverExpire}</Text>
                  <Text variant="caption" tone="muted">
                    {t.credits.neverExpireSub}
                  </Text>
                </View>
              </Row>
            </>
          ) : (
            <Text variant="caption" tone="muted">
              {t.credits.paidNote}
            </Text>
          )}
        </ScenicBody>
      </ScrollView>
      <Sheet visible={help} onClose={() => setHelp(false)} closeLabel={t.common.close}>
        <View style={{ gap: theme.spacing.sm }}>
          <Text variant="heading">{t.credits.title}</Text>
          <Text>{t.credits.earn}</Text>
        </View>
      </Sheet>
    </View>
  );
}
