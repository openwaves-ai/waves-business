import * as Sentry from '@sentry/nextjs';

import { isUnreported, SENTRY_PRIVACY } from '@/lib/sentryPrivacy';

Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  environment: process.env.NEXT_PUBLIC_ENV ?? process.env.NODE_ENV,
  ...SENTRY_PRIVACY,
  tracesSampler: ({ name, attributes, inheritOrSampleWith }) =>
    isUnreported({ name, attributes })
      ? 0
      : inheritOrSampleWith(process.env.NODE_ENV === 'development' ? 1.0 : 0.1),
});
