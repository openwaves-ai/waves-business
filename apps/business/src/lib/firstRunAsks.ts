/**
 * What a person is asked once, the first time the app opens signed in: may we
 * count how the app is used, and then the system's own notification prompt.
 * One after the other, so they never cover each other.
 */

import { useEffect, useRef } from 'react';

import { useStrings, type UiStrings } from '@/i18n';
import { InteractionManager } from '@/lib/afterInteractions';
import { useDialog } from '@/lib/dialog';
import {
  DIALOG_CANCEL,
  DIALOG_CONFIRM,
  isConfirmed,
  isUnasked,
  type DialogChoice,
  type DialogRequest,
} from '@/lib/dialogQueue';
import { trackInstallOnce, usageCountsSupported } from '@/lib/events';
import { askFirstRunPermissions } from '@/lib/firstRunPermissions';
import { setUsageChoice, setUsageOwner, usageChoice } from '@/lib/usageConsent';

type Ask = (request: DialogRequest) => Promise<DialogChoice>;

/** Asks about usage counts if this account never answered, then acts on the answer. Never throws. */
export async function askUsageCounts(
  ownerId: string,
  ask: Ask,
  words: UiStrings['privacy'],
): Promise<void> {
  if (!usageCountsSupported) return;
  // The auth provider names the owner too, but its effect may run after this one.
  await setUsageOwner(ownerId);
  if (usageChoice() === 'unasked') {
    const answer = await ask({
      title: words.usageAskTitle,
      body: words.usageAskBody,
      actions: [
        { id: DIALOG_CONFIRM, label: words.usageAskYes, tone: 'primary' },
        { id: DIALOG_CANCEL, label: words.usageAskNo, tone: 'quiet' },
      ],
    });
    // Never shown is not an answer: ask again next time. Closing it without a choice is a no.
    if (isUnasked(answer)) return;
    await setUsageChoice(ownerId, isConfirmed(answer));
  }
  trackInstallOnce();
}

/** The account being asked, so a remount (the lock screen) cannot put the question up twice. */
let asking: string | null = null;

/** Asks once `ready`: a real screen is showing and the intro is done. */
export function useFirstRunAsks(ownerId: string | null, ready: boolean): void {
  const { ask } = useDialog();
  const { t } = useStrings();
  const latest = useRef({ ask, words: t.privacy });
  useEffect(() => {
    latest.current = { ask, words: t.privacy };
  });
  useEffect(() => {
    if (!ready || !ownerId) return undefined;
    const task = InteractionManager.runAfterInteractions(() => {
      if (asking === ownerId) return;
      asking = ownerId;
      void askUsageCounts(ownerId, latest.current.ask, latest.current.words)
        .catch(() => {})
        .then(askFirstRunPermissions)
        .finally(() => {
          if (asking === ownerId) asking = null;
        });
    });
    return () => task.cancel();
  }, [ownerId, ready]);
}
