'use client';

/**
 * The frame every company page sits in. The business's own menu is part of the shell
 * (`company/CompanyNav`), so it is in the side bar on a computer and at the thumb on a phone.
 */

import { useEffect, type ReactNode } from 'react';

import { AppFrame } from '@/components/AppFrame';
import { Section } from '@/components/Shell';
import { SyncFailed } from '@/components/SyncFailed';
import { useStrings } from '@/i18n-context';
import { useCompanyView } from '@/lib/company/view';
import { useSync } from '@/lib/sync';

export function CompanyFrame({ groupId, children }: { groupId: string; children: ReactNode }) {
  return (
    <AppFrame current={Section.Companies}>
      {() => <Inner groupId={groupId}>{children}</Inner>}
    </AppFrame>
  );
}

function Inner({ groupId, children }: { groupId: string; children: ReactNode }) {
  const { t } = useStrings();
  const { hydrated, error } = useSync();
  const view = useCompanyView(groupId);
  // The companies list marks the company last opened.
  useEffect(() => {
    try {
      localStorage.setItem('waves.currentCompany', groupId);
    } catch {
      // private mode: the marker just does not show
    }
  }, [groupId]);

  if (!view.ready) {
    return (
      <div className="app-body">
        <div className="app-main">
          {error && !hydrated ? (
            <SyncFailed />
          ) : (
            <p className="faint">
              {hydrated ? t.company.common.notFound : t.company.common.loading}
            </p>
          )}
        </div>
      </div>
    );
  }

  return (
    <>
      {view.directoryFailed ? (
        <p className="error" role="alert" style={{ margin: '12px 16px 0' }}>
          {t.company.common.couldNotLoad}
        </p>
      ) : null}
      {children}
    </>
  );
}
