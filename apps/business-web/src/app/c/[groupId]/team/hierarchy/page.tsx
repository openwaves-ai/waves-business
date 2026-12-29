'use client';

import { useStrings } from '@/i18n-context';
import { plural } from '@/i18n';
import { useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';

import { CompanyFrame } from '@/components/CompanyFrame';
import { useCalendarStrings } from '@/lib/company/useCompanyStrings';
import { useEmployeeActions } from '@/lib/company/employeeDetail';
import { memberName, useCompanyView, type CompanyMember } from '@/lib/company/view';
import { friendlyError } from '@/lib/errors';

/** Owners, their managers and each manager's team in one tree. */
export default function CompanyHierarchyPage() {
  const s = useCalendarStrings();
  const { groupId } = useParams<{ groupId: string }>();
  return (
    <CompanyFrame groupId={groupId}>
      <div className="app-body">
        <div className="app-main">
          <div className="page-head">
            <h1>{s.hierarchyTitle}</h1>
          </div>
          <Tree groupId={groupId} />
        </div>
      </div>
    </CompanyFrame>
  );
}

function Tree({ groupId }: { groupId: string }) {
  const { locale } = useStrings();
  const s = useCalendarStrings();
  const view = useCompanyView(groupId);
  const { assign } = useEmployeeActions(groupId);
  const [error, setError] = useState<string | null>(null);
  const live = view.members.filter((m) => !m.left_at);
  const managers = live.filter((m) => m.role === 'manager');
  if (!view.isOwner) return <p className="faint">{s.none}</p>;

  const move = (m: CompanyMember, managerId: string) =>
    assign({ memberId: m.id, managerId: managerId || null, reason: '' }).then(
      () => setError(null),
      (e: unknown) =>
        setError(friendlyError(e, 'web.company.hierarchy', { fallback: s.couldNotSave })),
    );
  const row = (m: CompanyMember, pill?: string, sub?: string) => (
    <div
      key={m.id}
      // Side by side where both fit; on a phone the choice takes its own line and is read in full.
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        gap: 8,
        alignItems: 'center',
        justifyContent: 'space-between',
      }}
    >
      <div style={{ flex: '1 1 160px', minWidth: 0 }}>
        <Link href={`/c/${groupId}/statement/${m.id}`}>{memberName(m, s.someone)}</Link>
        {pill ? <span className="faint"> · {pill}</span> : null}
        <div className="faint">{[m.employee_id, sub].filter(Boolean).join(' · ')}</div>
      </div>
      {m.role === 'member' ? (
        <select
          style={{ flex: '1 1 220px', minWidth: 0 }}
          aria-label={s.reportsTo}
          value={m.manager_id ?? ''}
          onChange={(e) => void move(m, e.target.value)}
        >
          <option value="">{s.noManager}</option>
          {managers.map((g) => (
            <option key={g.id} value={g.id}>
              {memberName(g, s.someone)}
            </option>
          ))}
        </select>
      ) : null}
    </div>
  );
  const direct = live.filter((m) => m.role === 'member' && !m.manager_id);
  return (
    <>
      {error ? <p role="alert">{error}</p> : null}
      <h2>{s.owners}</h2>
      <div className="card">
        {live.filter((m) => m.role === 'admin').map((m) => row(m, s.pillOwner))}
      </div>
      {managers.map((mgr) => {
        const team = live.filter((m) => m.manager_id === mgr.id);
        return (
          <div className="card" key={mgr.id}>
            {row(
              mgr,
              s.manager,
              team.length === 1 ? s.employeeOne : plural(locale, team.length, s.employeeMany),
            )}
            {team.map((m) => row(m))}
          </div>
        );
      })}
      {direct.length > 0 ? (
        <>
          <h2>{s.reportsToOwners}</h2>
          <div className="card">{direct.map((m) => row(m))}</div>
        </>
      ) : null}
    </>
  );
}
