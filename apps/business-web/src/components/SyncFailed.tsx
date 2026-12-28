'use client';

/** The first load failed: say so and offer another try, in place of a "Loading…" that never ends. */

import { useState } from 'react';

import { useStrings } from '@/i18n-context';
import { useSync } from '@/lib/sync';

export function SyncFailed() {
  const { t } = useStrings();
  const { refresh } = useSync();
  const [busy, setBusy] = useState(false);
  return (
    <div role="alert">
      <p>{t.errors.couldNotLoad}</p>
      <button
        type="button"
        className="btn soft"
        disabled={busy}
        onClick={() => {
          setBusy(true);
          void refresh()
            .catch(() => undefined)
            .finally(() => setBusy(false));
        }}
      >
        {t.errors.tryAgain}
      </button>
    </div>
  );
}
