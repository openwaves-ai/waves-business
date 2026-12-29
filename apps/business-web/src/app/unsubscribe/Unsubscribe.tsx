'use client';

/**
 * `/unsubscribe?address=…&sig=…`: where the link in a Waves Business email leads.
 *
 * Opening it does nothing but ask. Mail scanners open every link in every message, so only the
 * button unsubscribes.
 */

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';

import { fill } from '@/i18n';
import { useStrings } from '@/i18n-context';
import {
  maskAddress,
  readUnsubscribeLink,
  unsubscribe,
  type UnsubscribeResult,
} from '@/lib/unsubscribe';

type State = 'ask' | 'working' | UnsubscribeResult;

/** The link does not change while the page is open. */
const never = () => () => undefined;

export function Unsubscribe() {
  const { t } = useStrings();
  const s = t.unsubscribe;
  // Null until the browser has read the link: the server never renders the address.
  const search = useSyncExternalStore(
    never,
    () => window.location.search,
    () => null,
  );
  const link = readUnsubscribeLink(search ?? '');
  const [state, setState] = useState<State>('ask');
  const heading = useRef<HTMLHeadingElement>(null);

  const ended = state === 'done' || state === 'invalid';
  // The button is gone, so focus goes to what replaced it.
  useEffect(() => {
    if (ended) heading.current?.focus();
  }, [ended]);

  const stop = async (): Promise<void> => {
    if (!link || state === 'working') return;
    setState('working');
    setState(await unsubscribe(link));
  };

  if (search === null) return <main className="guest" aria-busy="true" />;

  const [title, body] =
    state === 'done'
      ? [s.doneTitle, s.doneBody]
      : link === null || state === 'invalid'
        ? [s.invalidTitle, s.invalidBody]
        : // Isolated left to right, so an address keeps its order inside an Arabic sentence.
          [s.title, fill(s.body, { address: `\u2066${maskAddress(link.address)}\u2069` })];

  return (
    <main className="guest">
      <div className="card">
        <h1 ref={heading} tabIndex={-1}>
          {title}
        </h1>
        <p>{body}</p>
        {state === 'failed' ? (
          <p className="error" role="alert">
            {s.failed}
          </p>
        ) : null}
        {link !== null && !ended ? (
          <button
            type="button"
            className="btn block lg"
            aria-disabled={state === 'working'}
            onClick={() => void stop()}
          >
            {state === 'working' ? s.working : state === 'failed' ? s.retry : s.action}
          </button>
        ) : null}
      </div>
    </main>
  );
}
