'use client';

/** A new business's first screen: what to do first, instead of a page of zeroes. Each step ticks itself. */

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Check } from 'lucide-react';

import {
  materialiseClients,
  materialiseCompanyDocs,
  materialiseCompanyProjects,
} from '@waves/core';

import { useLocalized } from '@/lib/company/localized';
import { startStrings } from '@/lib/company/startStrings';
import { useCompanyView } from '@/lib/company/view';
import { NO_QUEUE, useSync } from '@/lib/sync';

const hiddenKey = (groupId: string) => `waves.firstSteps.${groupId}`;

function readHidden(groupId: string): boolean {
  try {
    return localStorage.getItem(hiddenKey(groupId)) === '1';
  } catch {
    return false;
  }
}

export function FirstSteps({ groupId }: { groupId: string }) {
  const s = useLocalized(startStrings);
  const { mirror } = useSync();
  const view = useCompanyView(groupId);
  const [hidden, setHidden] = useState(() => readHidden(groupId));
  const meId = view.me?.id ?? '';

  const steps = useMemo(() => {
    const live = (rows: readonly { deleted_at?: string | null }[]) =>
      rows.some((r) => !r.deleted_at);
    const base = `/c/${groupId}`;
    return [
      {
        title: s.stepPeople,
        body: s.stepPeopleBody,
        href: `${base}/team?seg=people`,
        done: view.members.some((m) => m.id !== meId && m.role !== 'vendor'),
      },
      {
        title: s.stepSite,
        body: s.stepSiteBody,
        href: `${base}/budgets`,
        done: live(materialiseCompanyProjects(mirror, NO_QUEUE, { groupId })),
      },
      {
        title: s.stepClient,
        body: s.stepClientBody,
        href: `${base}/clients/new`,
        done: materialiseClients(mirror, NO_QUEUE, { groupId }).clients.length > 0,
      },
      {
        title: s.stepEstimate,
        body: s.stepEstimateBody,
        href: `${base}/bills/new`,
        done:
          materialiseCompanyDocs(mirror, NO_QUEUE, {
            groupId,
            currency: view.currency,
            viewerMemberId: meId,
          }).length > 0,
      },
    ];
  }, [mirror, groupId, meId, view.members, view.currency, s]);

  if (hidden || view.suspended || steps.every((step) => step.done)) return null;

  const hide = () => {
    try {
      localStorage.setItem(hiddenKey(groupId), '1');
    } catch {
      // Not remembered; it is back on the next visit.
    }
    setHidden(true);
  };

  return (
    <section className="panel" aria-labelledby="first-steps">
      <h2 id="first-steps">{s.firstTitle}</h2>
      <p className="faint">{s.firstBody}</p>
      <ol className="first-steps">
        {steps.map((step, i) => (
          <li key={step.href}>
            <Link href={step.href} className="item">
              <span className="first-steps-mark" data-done={step.done || undefined}>
                {step.done ? <Check size={16} strokeWidth={2.5} aria-hidden /> : i + 1}
                {step.done ? <span className="sr-only">{s.done}</span> : null}
              </span>
              <span className="grow">
                <span className="title">{step.title}</span>
                <span className="faint">{step.body}</span>
              </span>
            </Link>
          </li>
        ))}
      </ol>
      <button type="button" className="btn soft" onClick={hide}>
        {s.hide}
      </button>
    </section>
  );
}
