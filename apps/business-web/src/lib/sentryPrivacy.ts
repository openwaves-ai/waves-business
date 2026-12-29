/**
 * What the Sentry SDK may collect on its own, in every runtime (browser,
 * server, edge).
 *
 * Sentry 11 replaced the single `sendDefaultPii: false` switch with this
 * per-category `dataCollection`, and its defaults collect *more* than the old
 * switch allowed — user fields, cookies, headers, request and response bodies.
 * Dropping the old line would have quietly started sending those. So every
 * category is turned off here, explicitly, matching what `sendDefaultPii:
 * false` meant before: an error report says where the code broke, never who it
 * broke for or what they were sending. `scrub` (from @waves/core) still runs
 * over every event in `beforeSend` as the second line.
 *
 * `stackFrameVariables` is off too: local variables in this app are amounts,
 * names and emails as often as anything else.
 */
import type * as Sentry from '@sentry/nextjs';

import { redactText, scrub, scrubSpan } from '@waves/core';

type Options = NonNullable<Parameters<typeof Sentry.init>[0]>;

const SENTRY_DATA_COLLECTION: Options['dataCollection'] = {
  userInfo: false,
  cookies: false,
  httpHeaders: false,
  httpBodies: [],
  urlQueryParams: false,
  graphQL: { document: false, variables: false },
  genAI: { inputs: false, outputs: false },
  databaseQueryData: false,
  queues: false,
  stackFrameVariables: false,
};

const UNREPORTED = '/unsubscribe';

/** A page whose address holds somebody's email address: no crash reports and no timings from it. */
export const isUnreportedPath = (pathname: string): boolean => pathname.startsWith(UNREPORTED);

/** The same for the server, where the path can sit in any field of an event. */
export const isUnreported = (event: unknown): boolean => JSON.stringify(event).includes(UNREPORTED);

/**
 * The one set of rules for everything that leaves, in all three runtimes.
 *
 * Timings need their own hook: Sentry 11 streams them and calls neither
 * `beforeSend` nor `beforeSendTransaction` for them.
 */
export const SENTRY_PRIVACY: Pick<
  Options,
  'dataCollection' | 'beforeSend' | 'beforeSendSpan' | 'beforeBreadcrumb' | 'integrations'
> = {
  dataCollection: SENTRY_DATA_COLLECTION,
  beforeSend: (event) => (isUnreported(event) ? null : scrub(event)),
  beforeSendSpan: (span) => scrubSpan(span),
  beforeBreadcrumb: (breadcrumb) => (breadcrumb.category === 'console' ? null : scrub(breadcrumb)),
  // Added to the default ones. Every envelope, and the trace header on a request,
  // repeats the name of the timing it belongs to, and no hook above sees that.
  integrations: [
    {
      name: 'RouteOnlyTraceHeader',
      setup: (client) => {
        client.on('createDsc', (header) => {
          if (header.transaction) header.transaction = redactText(header.transaction);
        });
      },
    },
  ],
};
