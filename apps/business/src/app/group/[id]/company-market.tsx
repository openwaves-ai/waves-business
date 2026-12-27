import { useState, type ReactNode } from 'react';
import { useLocalSearchParams } from 'expo-router';
import { randomUUID } from 'expo-crypto';
import { ActivityIndicator, KeyboardAvoidingView, TextInput, View } from 'react-native';

import {
  marketOrderId,
  rankMarketQuotes,
  VENDOR_ORDER_UNITS,
  type MarketQuote,
  type MarketRequest,
  type VendorOrderUnit,
} from '@waves/core';
import { Button, Screen, Text, useTheme } from '@waves/ui';

import { FieldLabel } from '@/components/company/EntryForm';
import { SuspendedGate } from '@/components/company/SuspendedBanner';
import { VendorDateField, VendorField } from '@/components/company/vendors/forms';
import { useOrderLabels } from '@/components/company/vendors/orderParts';
import { useVendorFormat } from '@/components/company/vendors/parts';
import {
  EmptyCard,
  ListCard,
  ListItem,
  PillButton,
  PlainHeader,
  ScenicBody,
  SegmentedPills,
  StandardCard,
} from '@/components/standard';
import { LargeTitle, useCollapsingTitle } from '@/components/standard/CollapsingTitle';
import { StatusScrollView } from '@/components/standard/StatusScrollView';
import { useCompanyEntries } from '@/data/companyEntries';
import { useVendorOrders } from '@/data/companyVendorOrders';
import {
  MARKET_ENABLED,
  useAcceptQuote,
  useAskMarket,
  useMarketHome,
  useMarketLink,
  useMarketRequest,
  useMarketStrings,
  useSaveMarketOrders,
  type MarketHome,
} from '@/data/market';
import { todayIso } from '@/data/personal';
import { fill, useStrings } from '@/i18n';
import { useBottomClearance } from '@/lib/clearance';
import { useDialog } from '@/lib/dialog';
import { router } from '@/lib/navigation';

/** Buy materials: ask cnote's sellers for prices, compare quotes, accept one. `new=1` asks, `requestId` opens one. */
export default function CompanyMarketScreen() {
  const {
    id = '',
    requestId = '',
    new: asking,
  } = useLocalSearchParams<{ id: string; requestId?: string; new?: string }>();
  const { isOwner } = useCompanyEntries(id);
  const { s } = useMarketStrings();
  if (!MARKET_ENABLED || !isOwner)
    return (
      <Frame title={s.title}>
        <Text tone="muted">{s.errOff}</Text>
      </Frame>
    );
  if (requestId) return <RequestView groupId={id} requestId={requestId} />;
  if (asking)
    return (
      <SuspendedGate groupId={id}>
        <AskForm groupId={id} />
      </SuspendedGate>
    );
  return <Home groupId={id} />;
}

function Frame({ title, children }: { title: string; children: ReactNode }) {
  const [collapseRef, collapse] = useCollapsingTitle();
  const clearance = useBottomClearance();
  const theme = useTheme();
  return (
    <Screen edges={[]}>
      <PlainHeader title={title} collapse={collapse} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        <StatusScrollView
          ref={collapseRef}
          scrollEventThrottle={16}
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingBottom: clearance + theme.spacing.xxl }}
        >
          <LargeTitle collapse={collapse} title={title} padded />
          <ScenicBody flush>{children}</ScenicBody>
        </StatusScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

function Failure({ text, onRetry }: { text: string | null; onRetry?: () => void }) {
  const theme = useTheme();
  const { s } = useMarketStrings();
  if (!text) return null;
  return (
    <StandardCard style={{ gap: theme.spacing.md }}>
      <Text accessibilityRole="alert" style={{ color: theme.color.negative }}>
        {text}
      </Text>
      {onRetry ? (
        <Button fullWidth label={s.refresh} variant="secondary" onPress={onRetry} />
      ) : null}
    </StandardCard>
  );
}

function Home({ groupId }: { groupId: string }) {
  const { s, say } = useMarketStrings();
  const home = useMarketHome(groupId, true);
  return (
    <Frame title={s.title}>
      <Text tone="muted">{s.intro}</Text>
      {home.isPending ? <ActivityIndicator /> : null}
      <Failure text={say(home.error)} onRetry={() => void home.refetch()} />
      {home.data ? (
        home.data.connected ? (
          <Requests groupId={groupId} home={home.data} />
        ) : (
          <Connect groupId={groupId} />
        )
      ) : null}
    </Frame>
  );
}

function Connect({ groupId }: { groupId: string }) {
  const theme = useTheme();
  const { s, say } = useMarketStrings();
  const link = useMarketLink(groupId);
  const [key, setKey] = useState('');
  return (
    <>
      <StandardCard style={{ gap: theme.spacing.md }}>
        <Text variant="heading">{s.connectTitle}</Text>
        <Text>{s.connectBody}</Text>
        <View style={{ gap: theme.spacing.sm }}>
          <FieldLabel>{s.keyLabel}</FieldLabel>
          <TextInput
            accessibilityLabel={s.keyLabel}
            value={key}
            onChangeText={setKey}
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
            maxLength={80}
            style={{
              color: theme.color.text,
              fontSize: 16,
              paddingVertical: theme.spacing.sm,
              borderBottomWidth: 1,
              borderBottomColor: theme.color.border,
            }}
          />
        </View>
        <Button
          fullWidth
          label={s.connect}
          disabled={!key.trim() || link.isPending}
          onPress={() => link.mutate(key.trim())}
        />
      </StandardCard>
      <Failure text={say(link.error)} />
    </>
  );
}

function Requests({ groupId, home }: { groupId: string; home: MarketHome }) {
  const theme = useTheme();
  const { s, say } = useMarketStrings();
  const link = useMarketLink(groupId);
  const { confirm } = useDialog();
  const disconnect = async () => {
    if (
      await confirm({
        title: s.disconnect,
        body: s.disconnectBody,
        confirmLabel: s.disconnect,
        tone: 'danger',
      })
    )
      link.mutate(null);
  };
  return (
    <>
      <Button
        fullWidth
        label={s.ask}
        onPress={() => router.push(`/group/${groupId}/company-market?new=1`)}
      />
      {home.requests.length === 0 ? (
        <EmptyCard icon="cart-outline" title={s.none} />
      ) : (
        <ListCard>
          {home.requests.map((r, i) => (
            <ListItem
              key={r.id}
              divider={i > 0}
              title={r.title}
              subtitle={
                r.sellers === 0
                  ? s.noSellers
                  : r.sellers === 1
                    ? s.askedOne
                    : fill(s.askedN, { n: r.sellers })
              }
              onPress={() => router.push(`/group/${groupId}/company-market?requestId=${r.id}`)}
            />
          ))}
        </ListCard>
      )}
      <StandardCard style={{ gap: theme.spacing.md }}>
        <Text tone="muted">{fill(s.connectedAs, { name: home.buyerName ?? '' })}</Text>
        <Button
          fullWidth
          label={s.disconnect}
          variant="ghostDanger"
          disabled={link.isPending}
          onPress={() => void disconnect()}
        />
      </StandardCard>
      <Failure text={say(link.error)} />
    </>
  );
}

interface Line {
  key: string;
  name: string;
  quantity: string;
  unit: VendorOrderUnit;
}
const blank = (): Line => ({ key: randomUUID(), name: '', quantity: '', unit: 'bags' });
const whole = (q: string) => /^[1-9]\d{0,6}$/.test(q.trim());

function AskForm({ groupId }: { groupId: string }) {
  const theme = useTheme();
  const v = useStrings().t.companyVendors;
  const { s, say } = useMarketStrings();
  const labels = useOrderLabels();
  const ask = useAskMarket(groupId);
  const [lines, setLines] = useState<Line[]>([blank()]);
  const [city, setCity] = useState('');
  const [pincode, setPincode] = useState('');
  const [neededBy, setNeededBy] = useState('');
  const patch = (key: string, p: Partial<Line>) =>
    setLines((all) => all.map((l) => (l.key === key ? { ...l, ...p } : l)));
  const valid =
    lines.every((l) => l.name.trim().length > 1 && whole(l.quantity)) &&
    city.trim().length > 1 &&
    (!pincode.trim() || /^[1-9]\d{5}$/.test(pincode.trim()));
  const submit = () =>
    ask.mutate(
      {
        city: city.trim(),
        pincode: pincode.trim(),
        neededBy,
        lines: lines.map((l) => ({
          name: l.name.trim(),
          quantity: Number(l.quantity),
          unit: l.unit,
        })),
      },
      {
        onSuccess: (r) => router.replace(`/group/${groupId}/company-market?requestId=${r.id}`),
      },
    );
  return (
    <Frame title={s.askTitle}>
      {lines.map((l) => (
        <StandardCard key={l.key} style={{ gap: theme.spacing.md }}>
          <VendorField
            label={v.itemName}
            value={l.name}
            onChange={(name) => patch(l.key, { name })}
            maxLength={120}
          />
          <VendorField
            label={v.itemQty}
            value={l.quantity}
            onChange={(quantity) => patch(l.key, { quantity })}
            maxLength={7}
            keyboardType="number-pad"
          />
          {l.quantity && !whole(l.quantity) ? (
            <Text variant="caption" style={{ color: theme.color.negative }}>
              {s.wholeOnly}
            </Text>
          ) : null}
          <FieldLabel>{v.itemUnit}</FieldLabel>
          <SegmentedPills
            options={VENDOR_ORDER_UNITS.map((u) => ({ value: u, label: labels.unit[u]! }))}
            value={l.unit}
            onChange={(unit) => patch(l.key, { unit })}
          />
          {lines.length > 1 ? (
            <Button
              fullWidth
              label={v.removeItem}
              variant="ghostDanger"
              onPress={() => setLines((all) => all.filter((x) => x.key !== l.key))}
            />
          ) : null}
        </StandardCard>
      ))}
      {lines.length < 20 ? (
        <View style={{ flexDirection: 'row' }}>
          <PillButton
            label={v.addItem}
            icon="add"
            chevron={false}
            onPress={() => setLines((all) => [...all, blank()])}
          />
        </View>
      ) : null}
      <StandardCard style={{ gap: theme.spacing.md }}>
        <VendorField label={s.city} value={city} onChange={setCity} maxLength={80} />
        <VendorField
          label={s.pincode}
          value={pincode}
          onChange={setPincode}
          maxLength={6}
          keyboardType="number-pad"
        />
        <VendorDateField label={s.neededBy} value={neededBy} onChange={setNeededBy} />
        <Text variant="caption" tone="muted">
          {s.shared}
        </Text>
      </StandardCard>
      <Failure text={say(ask.error)} />
      <Button
        fullWidth
        label={s.send}
        disabled={!valid || ask.isPending || ask.isSuccess}
        onPress={submit}
      />
    </Frame>
  );
}

function RequestView({ groupId, requestId }: { groupId: string; requestId: string }) {
  const theme = useTheme();
  const { s, say } = useMarketStrings();
  const { suspended } = useCompanyEntries(groupId);
  const f = useVendorFormat('INR');
  const labels = useOrderLabels();
  const orders = useVendorOrders(groupId);
  const query = useMarketRequest(groupId, requestId, true);
  const accept = useAcceptQuote(groupId, requestId);
  const save = useSaveMarketOrders(groupId);
  const { confirm } = useDialog();
  const request = query.data;
  const busy = accept.isPending || save.isPending || query.isFetching;
  const onAccept = async (q: MarketQuote) => {
    const yes = await confirm({
      title: fill(s.acceptAsk, { name: q.sellerName }),
      body: fill(s.acceptBody, { amount: f.money(BigInt(q.total)) }),
      confirmLabel: s.accept,
    });
    if (yes)
      accept.mutate(q.id, {
        onSuccess: (next) => save.mutate({ request: next, money: f.money }),
      });
  };
  const quotes = request ? ordered(request) : [];
  const best = request?.awards.length === 0 && quotes.length > 1 ? quotes[0]!.id : null;
  return (
    <Frame title={s.quotes}>
      {query.isPending ? <ActivityIndicator /> : null}
      {request ? (
        <StandardCard style={{ gap: theme.spacing.sm }}>
          {request.lines.map((l) => (
            <Text key={l.id} style={{ fontWeight: '600' }}>
              {`${l.name} · ${l.quantity} ${labels.unit[l.unit as VendorOrderUnit] ?? l.unit}`}
            </Text>
          ))}
          {request.city ? <Text tone="muted">{request.city}</Text> : null}
        </StandardCard>
      ) : null}
      {request && quotes.length === 0 ? (
        <Text tone="muted">{request.sellers === 0 ? s.noSellers : s.waiting}</Text>
      ) : null}
      {request
        ? quotes.map((q) => {
            const award = request.awards.find((a) => a.quoteId === q.id);
            const orderId = award ? marketOrderId(groupId, award.orderId) : null;
            const saved = !!orderId && orders.some((o) => o.id === orderId);
            const about = [q.sellerCity, q.verified ? s.verified : null].filter(Boolean);
            const terms = [
              q.leadTimeDays == null
                ? null
                : q.leadTimeDays === 1
                  ? s.dayOne
                  : fill(s.days, { n: q.leadTimeDays }),
              q.validUntil ? fill(s.validTill, { date: f.date(q.validUntil.slice(0, 10)) }) : null,
              q.notes,
            ].filter(Boolean);
            return (
              <StandardCard key={q.id} style={{ gap: theme.spacing.sm }}>
                {award || q.id === best ? (
                  <Text variant="caption" style={{ color: theme.color.brand, fontWeight: '700' }}>
                    {award ? s.accepted : s.best}
                  </Text>
                ) : null}
                <Text variant="heading">{q.sellerName}</Text>
                {about.length > 0 ? (
                  <Text variant="caption" tone="muted">
                    {about.join(' · ')}
                  </Text>
                ) : null}
                <Text tabular style={{ fontSize: 24, fontWeight: '800' }}>
                  {f.money(BigInt(q.total))}
                </Text>
                <Text variant="caption" tone="muted">
                  {fill(s.inclGst, { gst: f.money(BigInt(q.gst)) })}
                </Text>
                {request.lines.map((l) => {
                  const p = q.lines.find((x) => x.lineId === l.id);
                  return (
                    <View key={l.id} style={{ flexDirection: 'row', gap: theme.spacing.md }}>
                      <Text style={{ flex: 1 }}>{l.name}</Text>
                      <Text tabular>
                        {p && !p.cannotSupply && p.unitPrice != null
                          ? `${l.quantity} × ${f.money(BigInt(p.unitPrice))}`
                          : s.cannotSupply}
                      </Text>
                    </View>
                  );
                })}
                {terms.length > 0 ? (
                  <Text variant="caption" tone="muted">
                    {terms.join(' · ')}
                  </Text>
                ) : null}
                {award ? (
                  saved ? (
                    <>
                      <Text>{s.saved}</Text>
                      <Button
                        fullWidth
                        label={s.openOrder}
                        variant="secondary"
                        onPress={() =>
                          router.push(
                            `/group/${groupId}/company-vendor-order-detail?orderId=${orderId}`,
                          )
                        }
                      />
                    </>
                  ) : (
                    <Button
                      fullWidth
                      label={s.saveOrder}
                      disabled={busy || suspended}
                      onPress={() => save.mutate({ request, money: f.money })}
                    />
                  )
                ) : request.awards.length === 0 ? (
                  <Button
                    fullWidth
                    label={s.accept}
                    disabled={busy || suspended}
                    onPress={() => void onAccept(q)}
                  />
                ) : null}
              </StandardCard>
            );
          })
        : null}
      <Failure text={say(query.error ?? accept.error ?? save.error)} />
      <Button
        fullWidth
        label={s.refresh}
        variant="secondary"
        disabled={busy}
        onPress={() => void query.refetch()}
      />
    </Frame>
  );
}

/** What was accepted, then what can still be. */
function ordered(request: MarketRequest): MarketQuote[] {
  const accepted = new Set(request.awards.map((a) => a.quoteId));
  return [
    ...request.quotes.filter((q) => accepted.has(q.id)),
    ...rankMarketQuotes(request, todayIso()).filter((q) => !accepted.has(q.id)),
  ];
}
