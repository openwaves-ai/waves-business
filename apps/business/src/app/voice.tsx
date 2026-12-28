/**
 * Voice inside a business.
 *
 * One sentence, read on this phone, becomes one of three things: a question
 * about the business's entries (answered from what is already here), an
 * advance, wages, allowance or attendance an owner or manager records for
 * somebody, or the speaker's own expense. Nothing is written without a tap on
 * Confirm, and every write goes through the same hooks as the business screens,
 * so the server applies its own rules again.
 *
 * The microphone uses the phone's own speech recogniser, not a Waves voice
 * service, and the sentence is read on the phone.
 */

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { Redirect, useLocalSearchParams } from 'expo-router';
import { randomUUID } from 'expo-crypto';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { COMPANY_EXPENSE_CATEGORIES, format, money, type CurrencyCode } from '@waves/core';
import { Callout, Screen, Text, useTheme } from '@waves/ui';

import { AssistantComposer } from '@/components/AssistantComposer';
import { ChatBubble } from '@/components/chat/ChatBubble';
import { ChatCard, ChatHeaderAction } from '@/components/chat/ChatCard';
import { PlainHeader } from '@/components/standard';
import { SlideToCancel } from '@/components/voice/SlideToCancel';
import { VoiceFooter, type FooterSpec } from '@/components/voice/VoiceFooter';
import { VoiceTop } from '@/components/voice/VoiceStage';
import type { CaptureStage } from '@/components/VoiceCapture';
import { VoiceMicPanel } from '@/components/VoiceMicPanel';
import { useAddCompanyEntry, useCompanyEntries } from '@/data/companyEntries';
import { useSetAttendance, useWorkdayAccess } from '@/data/companyWorkday';
import { displayName, type MemberRow } from '@/data/types';
import { fill, useStrings } from '@/i18n';
import { hapticSuccess, hapticWarning } from '@/lib/assistantHaptics';
import { useViewerId } from '@/lib/auth';
import { awaitingApprovals } from '@/lib/companyPending';
import { friendlyError } from '@/lib/errors';
import { trackFeature } from '@/lib/events';
import { todayIso } from '@/lib/expenseForm';
import { router } from '@/lib/navigation';
import { pushToTalk } from '@/lib/pushToTalk';
import { useReducedMotion } from '@/lib/reducedMotion';
import { approvalsAnswer, companySpendAnswer, companyVoiceAsk } from '@/lib/voiceCompany';
import {
  companyVoiceLine,
  parseCompanyVoice,
  planCompanyVoice,
  type CompanyVoicePlan,
} from '@/lib/voiceCompanyAction';
import { ownExpenseDrafts, type OwnExpenseDraft } from '@/lib/voiceOwnExpense';

/** What the sentence came to. `text` is a finished line; the others wait for Confirm. */
type Outcome =
  | { kind: 'text'; text: string }
  | { kind: 'plan'; plan: CompanyVoicePlan; entryId: string }
  | { kind: 'expense'; drafts: OwnExpenseDraft[]; date: string };

export default function VoiceScreen() {
  const { group } = useLocalSearchParams<{ group?: string }>();
  // Voice belongs to one business; without it there is nothing to add to.
  if (!group) return <Redirect href="/" />;
  return <CompanyVoice key={group} groupId={group} />;
}

function CompanyVoice({ groupId }: { groupId: string }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { t, locale } = useStrings();
  const viewerId = useViewerId();
  const reduceMotion = useReducedMotion();
  const company = useCompanyEntries(groupId);
  const workday = useWorkdayAccess(groupId);
  const addEntry = useAddCompanyEntry(groupId);
  const setAttendance = useSetAttendance(groupId);

  const [heard, setHeard] = useState('');
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [missed, setMissed] = useState(false);
  const [typing, setTyping] = useState(false);
  const [typed, setTyped] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [stage, setStage] = useState<CaptureStage | null>(null);
  /** Bumped to remount the microphone for the next sentence. */
  const [attempt, setAttempt] = useState(0);
  /** One write at a time, held outside render so a double tap is one save. */
  const busy = useRef(false);
  /** False once the reader has left the microphone: its parting words are ignored. */
  const listening = useRef(false);

  const leave = (): void => {
    listening.current = false;
    if (router.canGoBack()) router.back();
    else router.dismissTo('/');
  };

  // A held microphone button opened this screen; how the hold ended is read here.
  const hold = useSyncExternalStore(pushToTalk.subscribe, pushToTalk.getSnapshot);
  const cancelledHold = hold.ended?.mode === 'cancel' ? hold.ended.seq : 0;
  useEffect(() => {
    if (cancelledHold === 0) return;
    leave();
    pushToTalk.take({ seq: cancelledHold, mode: 'cancel' });
  }, [cancelledHold]);

  const amountText = (minor: bigint): string =>
    format(money(minor, company.currency as CurrencyCode), { locale });

  const planLine = (plan: CompanyVoicePlan): string =>
    companyVoiceLine(plan, {
      today: todayIso(),
      strings: {
        entryCard: t.company.voiceEntryCard,
        attendanceCard: t.company.voiceAttendanceCard,
        whenToday: t.company.voiceWhenToday,
        whenYesterday: t.company.voiceWhenYesterday,
        askAmount: t.company.voiceAskAmount,
        askWho: t.company.voiceAskWho,
        askUnknown: t.company.voiceAskUnknown,
        askWhich: t.company.voiceAskWhich,
        ownerOnly: t.company.voiceOwnerOnly,
      },
      kindLabel: {
        advance: t.company.kAdvance,
        wages: t.company.kWages,
        allowance: t.company.kAllowance,
      },
      statusLabel: {
        present: t.company.attendancePresent,
        half: t.company.attendanceHalf,
        absent: t.company.attendanceAbsent,
      },
      money: amountText,
      fill,
    });

  /** An advance, wages, allowance or attendance, for whoever this viewer may record for. */
  const readPlan = (sentence: string): Outcome | null => {
    if (!company.isAdmin || company.suspended) return null;
    const intent = parseCompanyVoice(sentence, todayIso());
    if (!intent) return null;
    const named = (member: MemberRow) => ({
      id: member.id,
      name: displayName(member, null, null, t.misc.someone),
    });
    const plan = planCompanyVoice(intent, {
      today: todayIso(),
      currency: company.currency,
      isOwner: company.isOwner,
      entryPeople: company.members
        .filter(
          (member) =>
            !member.left_at &&
            company.manageableIds.has(member.id) &&
            (member.role === 'member' || (company.isOwner && member.role === 'manager')),
        )
        .map(named),
      attendancePeople: workday.people.map(named),
    });
    return { kind: 'plan', plan, entryId: randomUUID() };
  };

  /** "What is waiting for approval", "how much did we spend on fuel": from the entries here. */
  const readQuestion = (sentence: string): Outcome | null => {
    const ask = companyVoiceAsk(sentence);
    if (ask === 'unsupported') return { kind: 'text', text: t.company.voiceNotYet };
    if (ask === 'approvals') {
      const waiting = company.isAdmin
        ? awaitingApprovals(company)
        : company.entries.filter(
            (entry) =>
              !entry.deleted && entry.status === 'submitted' && entry.memberId === company.me?.id,
          );
      return {
        kind: 'text',
        text: approvalsAnswer({
          amounts: waiting.map((entry) => entry.amount),
          reviewing: company.isAdmin,
          currency: company.currency,
          locale,
          strings: t.company,
        }),
      };
    }
    const spend = companySpendAnswer({
      text: sentence,
      today: todayIso(),
      entries: company.entries,
      meId: company.me?.id,
      isAdmin: company.isAdmin,
      currency: company.currency,
      locale,
      names: new Map(
        company.members.map((member) => [
          member.id,
          displayName(member, viewerId, null, t.misc.someone),
        ]),
      ),
      categoryName: (key) => (t.categories as Record<string, string>)[key] ?? key,
      strings: t.company,
    });
    return spend === null ? null : { kind: 'text', text: spend };
  };

  const readExpense = (sentence: string): Outcome | null => {
    const read = ownExpenseDrafts(sentence, company.currency, randomUUID);
    if (read.status === 'none') return null;
    if (read.status === 'currency') {
      return {
        kind: 'text',
        text: fill(t.company.voiceCurrency, { currency: company.currency }),
      };
    }
    return { kind: 'expense', drafts: read.drafts, date: read.date ?? todayIso() };
  };

  const read = (sentence: string): void => {
    listening.current = false;
    setHeard(sentence);
    setError(null);
    const next = readPlan(sentence) ?? readQuestion(sentence) ?? readExpense(sentence);
    setOutcome(next);
    setMissed(next === null);
    if (next) {
      setTyping(false);
      setTyped('');
    } else if (!typing) {
      setAttempt((n) => n + 1);
    }
  };

  const again = (): void => {
    setOutcome(null);
    setMissed(false);
    setError(null);
    setHeard('');
    setTyping(false);
    setAttempt((n) => n + 1);
  };

  /** Correct the words: back to the keyboard with the sentence in it. */
  const editHeard = (): void => {
    setTyped(heard);
    setOutcome(null);
    setMissed(false);
    setError(null);
    setTyping(true);
  };

  const confirm = async (): Promise<void> => {
    if (!outcome || outcome.kind === 'text' || busy.current) return;
    if (outcome.kind === 'plan' && outcome.plan.status !== 'confirm') return;
    busy.current = true;
    setSaving(true);
    setError(null);
    try {
      let line: string;
      if (outcome.kind === 'plan' && outcome.plan.status === 'confirm') {
        const { write } = outcome.plan;
        line = planLine(outcome.plan);
        if (write.type === 'add_company_entry') {
          await addEntry.mutateAsync({
            entryId: outcome.entryId,
            memberId: write.memberId,
            entryKind: write.kind,
            data: {
              amount: write.amount.toString(),
              calcMode: 'typed',
              occurredOn: write.date,
              note: null,
              // A manager's advance comes out of their own pool.
              ...(company.isManager && write.kind === 'advance'
                ? { fundingManagerId: company.me?.id ?? null }
                : {}),
            },
          });
        } else {
          await setAttendance.mutateAsync({
            memberId: write.memberId,
            day: write.date,
            status: write.status,
            note: null,
          });
        }
      } else if (outcome.kind === 'expense') {
        // Always the speaker's own entry, never somebody else's.
        const me = company.me;
        if (!me) throw new Error('not a member of this business');
        for (const draft of outcome.drafts) {
          await addEntry.mutateAsync({
            // The draft's own id is the entry id, so a retry adds no duplicate.
            entryId: draft.id,
            memberId: me.id,
            entryKind: 'expense',
            data: {
              amount: draft.amount.toString(),
              category: (COMPANY_EXPENSE_CATEGORIES as readonly string[]).includes(
                draft.category ?? '',
              )
                ? draft.category
                : 'other',
              calcMode: 'typed',
              occurredOn: outcome.date,
              note: draft.note || t.voice.anExpense,
            },
          });
        }
        trackFeature('expense_voice');
        line = outcome.drafts
          .map((draft) => `${draft.note || t.voice.anExpense} ${amountText(draft.amount)}`)
          .join(', ');
      } else {
        return;
      }
      hapticSuccess();
      setOutcome({ kind: 'text', text: `${line}. ${t.company.voiceSaved}` });
    } catch (caught) {
      setError(friendlyError(caught, t.company.couldNotSave, 'voice.company'));
    } finally {
      busy.current = false;
      setSaving(false);
    }
  };

  const waiting =
    outcome?.kind === 'expense' || (outcome?.kind === 'plan' && outcome.plan.status === 'confirm');
  const footer: FooterSpec = waiting
    ? {
        primary: {
          label: t.company.voiceConfirm,
          icon: 'checkmark',
          disabled: saving,
          onPress: () => void confirm(),
        },
        secondary: { label: t.common.cancel, onPress: again },
      }
    : outcome
      ? {
          primary: { label: t.voiceScreen.done, icon: 'checkmark', onPress: leave },
          secondary: { label: t.voiceScreen.addAnother, onPress: again },
        }
      : {};

  return (
    <Screen edges={[]}>
      <PlainHeader
        title={t.voice.title}
        onBack={leave}
        trailing={
          !outcome && !typing ? (
            <ChatHeaderAction
              icon="keypad-outline"
              label={t.assistant.composerTypeInstead}
              onPress={() => {
                listening.current = false;
                setTyped(missed ? heard : '');
                setTyping(true);
              }}
            />
          ) : undefined
        }
      />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{
            paddingHorizontal: theme.spacing.lg,
            paddingVertical: theme.spacing.md,
            gap: theme.spacing.md,
            flexGrow: 1,
          }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {error ? <Callout tone="negative">{error}</Callout> : null}
          {outcome ? (
            <>
              <ChatBubble
                text={heard}
                editLabel={t.voiceScreen.editHeard}
                onEdit={waiting && !saving ? editHeard : undefined}
              />
              {outcome.kind === 'expense' ? (
                <ChatCard>
                  {outcome.drafts.map((draft) => (
                    <View
                      key={draft.id}
                      style={{ flexDirection: 'row', gap: theme.spacing.md, alignItems: 'center' }}
                    >
                      <Text style={{ flex: 1 }}>{draft.note || t.voice.anExpense}</Text>
                      <Text style={{ fontWeight: '700' }}>{amountText(draft.amount)}</Text>
                    </View>
                  ))}
                </ChatCard>
              ) : (
                <ChatCard>
                  <Text style={{ fontWeight: '700' }}>
                    {outcome.kind === 'text' ? outcome.text : planLine(outcome.plan)}
                  </Text>
                </ChatCard>
              )}
            </>
          ) : typing ? (
            <>
              {missed ? <Callout tone="warning">{t.voice.noAmount}</Callout> : null}
              <AssistantComposer
                value={typed}
                onChangeText={setTyped}
                onSend={read}
                onUseMic={again}
              />
            </>
          ) : (
            <>
              <VoiceTop
                status={stage?.status ?? 'ready'}
                micMode={stage?.micMode ?? 'start'}
                onMicPress={() => stage?.onMicPress()}
                reduceMotion={reduceMotion}
                level={stage?.level ?? null}
              />
              <VoiceMicPanel
                key={attempt}
                onDone={(sentence) => {
                  if (listening.current) read(sentence);
                }}
                onStage={setStage}
                hints={company.members
                  .filter((member) => !member.left_at)
                  .map((member) => displayName(member, null, null, ''))
                  .filter(Boolean)}
                missed={missed}
                heard={missed ? heard : ''}
                autoStart={!missed}
                endSignal={hold.ended}
                onEndConsumed={() => pushToTalk.take()}
                onListen={() => {
                  listening.current = true;
                  setMissed(false);
                }}
              />
              {/* Only while a finger is on the microphone button that opened this screen. */}
              {hold.holding ? (
                <SlideToCancel
                  label={t.voice.slideToCancel}
                  onCancel={() => {
                    hapticWarning();
                    pushToTalk.cancel();
                  }}
                />
              ) : null}
            </>
          )}
        </ScrollView>
        <VoiceFooter spec={footer} inset={insets.bottom} />
      </KeyboardAvoidingView>
    </Screen>
  );
}
