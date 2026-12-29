'use client';

/** Under one person on Pay wages: days a payment misses, and worked days before a first payment. */
import Link from 'next/link';
import { unpaidBeforeText, wageChangeText, type CompanyEntry, type WageChange } from '@waves/core';

import { useStrings } from '@/i18n-context';
import { formatDay } from '@/lib/company/dates';
import { canOfferUndo } from '@/lib/company/undo';

export function WageNotes({
  groupId,
  changes,
  before,
  entries,
  viewer,
  onStartFrom,
}: {
  groupId: string;
  changes: readonly WageChange[];
  before: { readonly from: string; readonly days: string } | null;
  entries: readonly CompanyEntry[];
  viewer: { isOwner: boolean; meId: string | null };
  onStartFrom: (day: string) => void;
}) {
  const { language, locale } = useStrings();
  const date = (iso: string): string => formatDay(iso, locale);
  const offer = before ? unpaidBeforeText(before, language, date) : null;
  return (
    <>
      {changes.map((change) => {
        const entry = entries.find((e) => e.id === change.entryId);
        const note = wageChangeText(change, language, date, !!entry && canOfferUndo(entry, viewer));
        return (
          <p key={change.entryId} role="note">
            {note.text}{' '}
            {note.action ? (
              <Link href={`/c/${groupId}/entry/${change.entryId}`}>{note.action}</Link>
            ) : null}
          </p>
        );
      })}
      {before && offer ? (
        <p role="note">
          {offer.text}{' '}
          <button type="button" className="btn soft" onClick={() => onStartFrom(before.from)}>
            {offer.action}
          </button>
        </p>
      ) : null}
    </>
  );
}
