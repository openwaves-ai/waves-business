'use client';

import Link from 'next/link';

import { fill, plural, type WebStrings } from '@/i18n';
import { useStrings } from '@/i18n-context';
import { webHref, type CompanyActivityEvent } from '@/lib/company/activity';
import { money } from '@/lib/money';
import { formatMoment } from '@/lib/company/dates';

/** The sentence for one event, in the reader's language. */
export function activityText(
  a: WebStrings['company']['activity'],
  event: CompanyActivityEvent,
  locale: string,
): string {
  const template =
    event.text === 'attendanceMany'
      ? plural(locale, Number(event.vars.count), a.attendanceMany)
      : a[event.text];
  const vars: Record<string, string | number> = { ...event.vars };
  // `status` arrives as a key (present/half/absent); say it in words.
  if (typeof vars.status === 'string') {
    const words = { present: a.statusPresent, half: a.statusHalf, absent: a.statusAbsent };
    vars.status = words[vars.status as keyof typeof words] ?? vars.status;
  }
  return fill(template, vars);
}

export function ActivityRows({
  groupId,
  events,
}: {
  groupId: string;
  events: readonly CompanyActivityEvent[];
}) {
  const { t, locale } = useStrings();
  return (
    <>
      {events.map((event) => (
        <Link key={event.id} href={webHref(groupId, event.href)} className="item">
          <span className="grow">
            <span className="title sentence">
              {activityText(t.company.activity, event, locale)}
            </span>
            <span className="meta">{formatMoment(event.at, locale)}</span>
          </span>
          {event.amount ? (
            <span>{money(event.amount.minor, event.amount.currency, locale)}</span>
          ) : null}
        </Link>
      ))}
    </>
  );
}
