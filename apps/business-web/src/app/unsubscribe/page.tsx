import type { Metadata } from 'next';

import { Unsubscribe } from './Unsubscribe';

/** The link carries somebody's address, so it is neither indexed nor passed on as a referrer. */
export const metadata: Metadata = {
  title: 'Waves Business',
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
};

export default function UnsubscribePage() {
  return <Unsubscribe />;
}
