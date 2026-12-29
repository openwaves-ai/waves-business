import * as Sentry from '@sentry/nextjs';

import { scrub } from '@waves/core';

import { isUnreported, SENTRY_DATA_COLLECTION } from '@/lib/sentryPrivacy';

Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  environment: process.env.NEXT_PUBLIC_ENV ?? process.env.NODE_ENV,
  dataCollection: SENTRY_DATA_COLLECTION,
  tracesSampler: ({ name, attributes, inheritOrSampleWith }) =>
    isUnreported({ name, attributes })
      ? 0
      : inheritOrSampleWith(process.env.NODE_ENV === 'development' ? 1.0 : 0.1),
  beforeSend: (event) => (isUnreported(event) ? null : scrub(event)),
});
