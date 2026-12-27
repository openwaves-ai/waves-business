'use client';

/** Add somebody by name: a site worker needs a place on the team, not an account. */

import { useState } from 'react';
import Link from 'next/link';

import { ErrorLine, useAction } from '@/components/company/Bits';
import { fill } from '@/i18n';
import { readNewPerson } from '@/lib/company/addPerson';
import { useEmployeeActions } from '@/lib/company/employeeDetail';
import { useLocalized } from '@/lib/company/localized';
import { startStrings } from '@/lib/company/startStrings';
import { useCompanyView } from '@/lib/company/view';
import { useSync } from '@/lib/sync';
import { waves } from '@/lib/waves';

export function AddPerson({ groupId, open = false }: { groupId: string; open?: boolean }) {
  const s = useLocalized(startStrings);
  const view = useCompanyView(groupId);
  const employee = useEmployeeActions(groupId);
  const { refresh } = useSync();
  const action = useAction('web.company.addPerson');
  const [showing, setShowing] = useState(open);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [wage, setWage] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  if (!view.isAdmin || view.suspended) return null;

  const submit = async (): Promise<void> => {
    if (action.busy) return;
    setNotice(null);
    setProblem(null);
    const read = readNewPerson({ name, phone, wage }, view.currency);
    if ('problem' in read) {
      setProblem(
        read.problem === 'phone' ? s.badPhone : read.problem === 'wage' ? s.badWage : null,
      );
      return;
    }
    const { person } = read;
    let message = fill(s.added, { name: person.name });
    const saved = await action.run(async () => {
      const memberId = await waves.addGhostMember({
        groupId,
        name: person.name,
        phone: person.phone,
      });
      // The server answers a phone number it already knows with the person who has it: their
      // name and wage are not this form's to change.
      if (view.members.some((m) => m.id === memberId)) {
        message = s.alreadyHere;
        return;
      }
      if (person.dailyRateMinor) {
        try {
          await employee.setRate({
            memberId,
            dailyRateMinor: person.dailyRateMinor,
            payType: 'daily',
            payAmountMinor: person.dailyRateMinor,
          });
        } catch {
          // The person is in; adding them again would make a second one.
          message = fill(s.rateNotSaved, { name: person.name });
        }
      }
      // The person is saved whether or not this read lands; the next sync brings them in.
      await refresh().catch(() => undefined);
    });
    if (!saved) return;
    setName('');
    setPhone('');
    setWage('');
    setNotice(message);
  };

  if (!showing) {
    return (
      <button type="button" className="btn brand" onClick={() => setShowing(true)}>
        {s.addPerson}
      </button>
    );
  }

  return (
    <form
      className="panel"
      aria-label={s.addPerson}
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <h2>{s.addPerson}</h2>
      <p className="faint">{s.addPersonBody}</p>
      <div className="field-row">
        <label className="field">
          <span className="field-label">{s.name}</span>
          <input value={name} maxLength={80} onChange={(e) => setName(e.target.value)} />
        </label>
        <label className="field">
          <span className="field-label">{s.phone}</span>
          <input
            type="tel"
            autoComplete="off"
            value={phone}
            placeholder={s.phoneHint}
            onChange={(e) => setPhone(e.target.value)}
          />
        </label>
        <label className="field">
          <span className="field-label">{s.dailyWage}</span>
          <input inputMode="decimal" value={wage} onChange={(e) => setWage(e.target.value)} />
        </label>
      </div>
      <ErrorLine message={problem ?? action.error} />
      {notice ? <p role="status">{notice}</p> : null}
      <p>
        <button type="submit" className="btn brand" disabled={action.busy || !name.trim()}>
          {s.save}
        </button>{' '}
        {view.isOwner ? (
          <Link className="btn soft" href={`/g/${groupId}/invite`}>
            {s.sendLink}
          </Link>
        ) : null}
      </p>
    </form>
  );
}
