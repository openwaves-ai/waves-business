/**
 * What the app is doing about the network, said plainly.
 *
 * ADR-005 makes offline a normal state rather than an error, so this is not an
 * alarm. It appears only when there is something the user might otherwise
 * wonder about — unsent changes, or a change the server refused — and says what
 * is true: the entry is saved, it just hasn't left the phone yet.
 */

import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, View } from 'react-native';

import {
  companyError,
  companyErrorText,
  format as formatMoney,
  money,
  MutationKind,
  pendingMutations,
  RefusalReason,
  refusalReason,
  SyncTable,
  type CurrencyCode,
} from '@waves/core';
import { Card, iconSize, Row, Text, useTheme } from '@waves/ui';

import { fill, plural, useStrings, withDialCode } from '@/i18n';

import { useDialog } from '@/lib/dialog';
import { router } from '@/lib/navigation';

import { isPhoneCountryError } from '@/lib/phone';
import { refusedChange } from '@/lib/refusedChange';
import { SyncNetworkPreference, useSyncNetwork } from '@/lib/syncNetwork';
import { useSync } from '@/sync';

/**
 * The group's banner, only when one of its changes needs a person: refused or
 * waiting on two-step. The same rule the group ledger uses
 * (`stalledHere` in group/[id]/index.tsx), for screens without that ledger: a
 * company, whose own create could be refused with nothing on screen saying so.
 */
export function StalledSyncBanner({
  groupId,
  aboutId,
}: {
  groupId: string;
  /** The vendor or line this screen is about: its own refusal is shown before any other. */
  aboutId?: string;
}) {
  const { rejected, twoStepRequired } = useSync();
  const stalled =
    twoStepRequired.includes(groupId) || rejected.some((item) => item.groupId === groupId);
  return stalled ? <SyncBanner groupId={groupId} aboutId={aboutId} /> : null;
}

export function SyncBanner({ groupId, aboutId }: { groupId?: string; aboutId?: string }) {
  const theme = useTheme();
  const { t, locale, language } = useStrings();
  const { status, queue, rejected, retry, discard, mirror, twoStepRequired } = useSync();
  const { preference: syncNetwork } = useSyncNetwork();
  const { confirm } = useDialog();

  // Refusals stay in the queue now (they are what keeps their row on screen),
  // so "pending" has to mean the ones still on their way — otherwise a refused
  // change would be counted twice: once as red, once as "sending…".
  const unsent = pendingMutations(queue);
  const pending = groupId ? unsent.filter((item) => item.groupId === groupId) : unsent;
  const refused = groupId ? rejected.filter((item) => item.groupId === groupId) : rejected;

  // Two-step comes first: it is the reason writes wait, and it has one fix.
  const gated = groupId ? twoStepRequired.filter((id) => id === groupId) : twoStepRequired;
  if (gated[0]) {
    const company = mirror.tables[SyncTable.Groups]?.[gated[0]]?.name;
    return (
      <Pressable
        onPress={() => router.push('/settings/two-step')}
        accessibilityRole="button"
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 10,
          padding: 12,
          borderRadius: 16,
          backgroundColor: theme.color.brandSoft,
        }}
      >
        <Ionicons name="shield-checkmark" size={26} color={theme.color.brand} />
        <Text variant="body" tone="brand" style={{ flex: 1, fontWeight: '700' }}>
          {typeof company === 'string' && company
            ? fill(t.twoStep.bannerVerify, { company })
            : t.twoStep.bannerVerifyGeneric}
        </Text>
        <Ionicons name="chevron-forward" size={iconSize.base} color={theme.color.brand} />
      </Pressable>
    );
  }

  // A refused change gets one compact row: what happened, why, Try again, and
  // ✕ to let it go.
  const queuedFor = (id: string) => queue.find((item) => item.clientMutationId === id);
  const isAbout = (id: string) => {
    const p = queuedFor(id)?.payload as { vendorId?: unknown; entryId?: unknown } | undefined;
    return !!aboutId && (p?.vendorId === aboutId || p?.entryId === aboutId);
  };
  const stopped = refused.find((item) => isAbout(item.clientMutationId)) ?? refused[0];
  if (stopped) {
    // Trying again only helps when the cause can pass; for the rest the one
    // honest action is to let the change go.
    const reason = refusalReason(stopped.code ?? '');
    // A company code with its own sentence (wages, leave, ids...) says exactly what to fix.
    // The older reasons keep their wording; this only replaces the vague ones.
    const companyWords =
      reason === RefusalReason.Generic || reason === RefusalReason.Conflict
        ? companyErrorText(stopped.code, language)
        : null;
    // A stored change that can never succeed (figures moved) is only worth letting go.
    const canRetry =
      (reason === RefusalReason.Conflict || reason === RefusalReason.Generic) &&
      !['review', 'refetch'].includes(companyError(stopped.code)?.fix ?? '');
    // Never the raw server string; a bare uncoded number gets the one friendly
    // sentence, anything else the specific reason for its code. The raw reason
    // still travels to Sentry via the sync engine.
    const detail = isPhoneCountryError(stopped)
      ? withDialCode(t.people.phoneNeedsCountryCode)
      : (companyWords ?? t.sync.refusal[reason]);
    // Say which change it was: it is off the screens, so the banner is the only place naming it.
    const change = queuedFor(stopped.clientMutationId);
    const what = change ? refusedChange(change, mirror, queue) : null;
    const currency = mirror.tables[SyncTable.Groups]?.[stopped.groupId]?.default_currency;
    const about = what
      ? [
          what.name,
          what.amountMinor !== null && typeof currency === 'string'
            ? formatMoney(money(what.amountMinor, currency as CurrencyCode), { locale })
            : null,
        ].filter(Boolean)
      : [];
    const title = what?.thing
      ? [t.sync.changed[what.thing], about.join(' · ')].filter(Boolean).join(': ')
      : t.extras.oneChangeFailed;
    const vendorId =
      change?.kind === MutationKind.CompanyVendorSet
        ? (change.payload as { vendorId?: string }).vendorId
        : undefined;
    const letGo = async () => {
      // ✕ reads as "dismiss", but it drops data only this phone has, so ask once.
      const ok = await confirm({
        title: t.sync.discardTitle,
        body: t.sync.discardBody,
        confirmLabel: t.extras.discardIt,
        tone: 'danger',
      });
      if (ok) void discard(stopped.clientMutationId);
    };
    return (
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 10,
          paddingVertical: 10,
          paddingLeft: 12,
          paddingRight: 6,
          borderRadius: 12,
          backgroundColor: theme.color.negativeSoft,
        }}
      >
        <Ionicons name="alert-circle" size={26} color={theme.color.negative} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text variant="body" tone="negative" numberOfLines={2} style={{ fontWeight: '700' }}>
            {title}
          </Text>
          <Text variant="caption" tone="muted" numberOfLines={5}>
            {what?.thing ? `${t.sync.notSaved} ${detail}` : detail}
          </Text>
        </View>
        {canRetry || vendorId ? (
          <Pressable
            onPress={() =>
              vendorId
                ? router.push(
                    `/group/${stopped.groupId}/company-vendor-add?vendorId=${encodeURIComponent(vendorId)}`,
                  )
                : void retry(stopped.clientMutationId)
            }
            accessibilityRole="button"
            accessibilityLabel={vendorId ? t.sync.openAgain : t.extras.tryAgain}
            hitSlop={6}
            style={({ pressed }) => ({
              paddingHorizontal: 12,
              paddingVertical: 6,
              borderRadius: 999,
              borderWidth: 1.5,
              borderColor: theme.color.brand,
              opacity: pressed ? 0.6 : 1,
            })}
          >
            <Text variant="caption" tone="brand" style={{ fontWeight: '700' }}>
              {vendorId ? t.sync.openAgain : t.extras.tryAgain}
            </Text>
          </Pressable>
        ) : null}
        <Pressable
          onPress={() => void letGo()}
          accessibilityRole="button"
          accessibilityLabel={t.extras.discardIt}
          hitSlop={8}
          style={({ pressed }) => ({
            width: 32,
            height: 32,
            alignItems: 'center',
            justifyContent: 'center',
            opacity: pressed ? 0.6 : 1,
          })}
        >
          <Ionicons name="close" size={20} color={theme.color.textMuted} />
        </Pressable>
      </View>
    );
  }

  if (pending.length === 0 && status !== 'offline' && status !== 'error') return null;

  // Held back by the network preference: online, but not over a connection the
  // user allows sync on. Say which network it is waiting for, not "offline" —
  // the phone is not offline, it is being polite about data.
  if (status === 'metered') {
    return (
      <Card style={{ backgroundColor: theme.color.buttonPrimary, gap: theme.spacing.xs }}>
        <Row style={{ gap: theme.spacing.sm }}>
          <Ionicons
            name="cloud-offline-outline"
            size={iconSize.md}
            color={theme.color.onButtonPrimary}
          />
          <View style={{ flex: 1 }}>
            <Text variant="caption" tone="onButtonPrimary">
              {syncNetwork === SyncNetworkPreference.Cellular
                ? t.sync.waitingCellular
                : t.sync.waitingWifi}
            </Text>
          </View>
        </Row>
      </Card>
    );
  }

  // Three different truths, and saying the wrong one is worse than saying
  // nothing: "syncing…" while every request is failing reads as a hang, and
  // eventually as lost data.
  //
  // The count is pluralised rather than glued together from a number and a
  // word. These four sentences were the last English left in the app after the
  // i18n sweep, and "3 changes" cannot be built by suffixing anything in Tamil,
  // Hindi or Arabic.
  const { icon, message } =
    status === 'offline'
      ? {
          icon: 'cloud-offline-outline' as const,
          message:
            pending.length > 0
              ? plural(locale, pending.length, t.misc.offlineWithCount)
              : t.misc.offlineSaved,
        }
      : status === 'error'
        ? {
            icon: 'cloud-offline-outline' as const,
            // With nothing queued there is no count to quote — a bare "0 changes
            // saved here, waiting to send" is both wrong (nothing is waiting) and
            // alarming on a phone that is plainly online.
            message:
              pending.length > 0
                ? plural(locale, pending.length, t.misc.cantReachServer)
                : t.misc.cantReachServerIdle,
          }
        : {
            icon: 'sync-outline' as const,
            message: plural(locale, pending.length, t.misc.syncingCount),
          };

  return (
    <Card style={{ backgroundColor: theme.color.buttonPrimary, gap: theme.spacing.xs }}>
      <Row style={{ gap: theme.spacing.sm }}>
        <Ionicons name={icon} size={iconSize.md} color={theme.color.onButtonPrimary} />
        <View style={{ flex: 1 }}>
          <Text variant="caption" tone="onButtonPrimary">
            {message}
          </Text>
        </View>
      </Row>
      {/* The raw exception used to print here under the friendly line — things
          like "NativeStatement.finalizeAsync ... database is locked". It is an
          internal message, never translated and never actionable, and it made a
          normal offline state read as a broken app. It still travels to Sentry
          via reportHandled; it just no longer lands on the screen. The friendly
          line above already says the one thing the user needs: saved here,
          waiting to send. */}
    </Card>
  );
}
