import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import { APP_STORE_ID } from '@/lib/storeLinks';

/**
 * Invite pages offer the app in iPhone Safari's banner, once this app has its own
 * App Store id (`NEXT_PUBLIC_APP_STORE_ID`). Unset, there is no banner: naming
 * another app's id here would offer people the wrong app.
 */
export const metadata: Metadata = APP_STORE_ID
  ? { other: { 'apple-itunes-app': `app-id=${APP_STORE_ID}` } }
  : {};

export default function JoinLayout({ children }: { children: ReactNode }) {
  return children;
}
