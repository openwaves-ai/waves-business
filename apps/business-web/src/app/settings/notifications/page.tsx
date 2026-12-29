'use client';

/**
 * What Waves Business may tell you about, on the phone and by email.
 *
 * The switches live on the profile, which is shared with the Waves app, and the server reads them
 * when it sends. Only the ones a business notification can fall under are offered; the others
 * (settlements, nudges, the group digest, the weekly email) belong to the Waves app and are kept
 * as they are when one here is changed. No permission card: a browser receives no push.
 *
 * Every switch saves as it is flipped and rolls back if the save is refused.
 */

import { useEffect, useState } from 'react';
import Link from 'next/link';

import { DEFAULT_NOTIFICATION_PREFS, type NotificationPrefs } from '@waves/api-client';

import { AppFrame } from '@/components/AppFrame';
import { Section } from '@/components/Shell';
import { SkeletonRows } from '@/components/Skeleton';
import { useStrings } from '@/i18n-context';
import { friendlyError } from '@/lib/errors';
import { waves } from '@/lib/waves';

export default function NotificationsPage() {
  return <AppFrame current={Section.Settings}>{() => <Notifications />}</AppFrame>;
}

function Notifications() {
  const { t } = useStrings();

  const [prefs, setPrefs] = useState<NotificationPrefs>(DEFAULT_NOTIFICATION_PREFS);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const row = await waves.myProfile();
        if (active && row)
          setPrefs({ ...DEFAULT_NOTIFICATION_PREFS, ...(row.notification_prefs ?? {}) });
      } catch (caught) {
        if (active)
          setFailed(
            friendlyError(caught, 'web.notifications.load', {
              fallback: t.errors.couldNotLoad,
              offline: t.errors.offline,
            }),
          );
      } finally {
        if (active) setReady(true);
      }
    })();
    return () => {
      active = false;
    };
  }, [t.errors.couldNotLoad, t.errors.offline]);

  const toggle = async (key: keyof NotificationPrefs, value: boolean): Promise<void> => {
    const previous = prefs;
    const next = { ...prefs, [key]: value };
    setPrefs(next);
    setStatus(null);
    setBusy(true);
    try {
      await waves.updateProfile({ notification_prefs: next });
    } catch (caught) {
      setPrefs(previous);
      setStatus(
        friendlyError(caught, 'web.notifications.save', { fallback: t.errors.couldNotSave }),
      );
    } finally {
      setBusy(false);
    }
  };

  const push: { key: keyof NotificationPrefs; title: string; body: string }[] = [
    {
      key: 'involvesMe',
      title: t.notifications.involvesMe,
      body: t.notifications.involvesMeBody,
    },
    {
      key: 'companyUpdates',
      title: t.notifications.companyUpdates,
      body: t.notifications.companyUpdatesBody,
    },
  ];

  const email: { key: keyof NotificationPrefs; title: string; body: string }[] = [
    { key: 'email', title: t.notifications.emailAll, body: t.notifications.emailAllBody },
  ];

  const row = (entry: { key: keyof NotificationPrefs; title: string; body: string }) => (
    <label key={entry.key} className="field row-field">
      <input
        type="checkbox"
        checked={prefs[entry.key]}
        disabled={busy || !ready}
        onChange={(event) => void toggle(entry.key, event.target.checked)}
      />
      <span className="grow">
        <span className="title">{entry.title}</span>
        <span className="meta">{entry.body}</span>
      </span>
    </label>
  );

  if (!ready) return <SkeletonRows rows={6} />;
  if (failed) return <p className="error">{failed}</p>;

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>{t.notifications.title}</h1>
          <div className="sub">{t.notifications.neverSpam}</div>
        </div>
      </div>

      {status ? <p className="error">{status}</p> : null}

      <section className="panel">
        <div className="panel-head">
          <h2>{t.notifications.pushSection}</h2>
        </div>
        <p className="meta">{t.notifications.pushOnWeb}</p>
        {push.map(row)}
      </section>

      <section className="panel">
        <div className="panel-head">
          <h2>{t.notifications.emailSection}</h2>
        </div>
        {email.map(row)}
      </section>

      <p className="faint">{t.notifications.footnote}</p>

      <p className="faint">
        <Link className="plain-link" href="/settings">
          {t.settings.title}
        </Link>
      </p>
    </div>
  );
}
