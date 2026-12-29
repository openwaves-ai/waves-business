import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { signedUrls } from '@/lib/signedUrlCache';
// How often to re-ask the resolver. Well inside the 15 minutes the cache leaves
// on any URL it serves, so the replacement is loaded before the one on screen
// can expire.
const REFRESH_MS = 5 * 60 * 1000;

export function useSignedUrl(
  key: string | null | undefined,
  resolve: (key: string) => Promise<string | null>,
): string | null {
  const path = key ?? null;
  const [resolved, setResolved] = useState<{ key: string | null; url: string | null }>({
    key: null,
    url: null,
  });

  if (resolved.key !== path) setResolved({ key: path, url: null });

  // The three callers pass a module-level resolver (`groupPhotoUrl`,
  // `avatarPhotoUrl`, `capturePhotoUrl`) — stable identities — so `resolve` is
  // an honest dependency here and does not churn the effect.
  useEffect(() => {
    if (!path) return;
    let active = true;
    // mint() fires from three places — the initial call, the timer and the
    // foreground listener — so several can be in flight at once. A slower older
    // request must not resolve after a newer one and overwrite the fresh URL
    // (or push `lastMintAt` forward), so each mint takes a ticket and only the
    // latest one is allowed to apply its result.
    let latest = 0;

    const mint = (): void => {
      const ticket = (latest += 1);
      void resolve(path)
        .then((url) => {
          if (!active || ticket !== latest) return;
          // The same URL back (a cache hit) keeps the same state, so a refresh
          // that changed nothing does not re-render the image.
          setResolved((prev) =>
            prev.key === path && prev.url === url ? prev : { key: path, url },
          );
        })
        .catch(() => {
          if (active && ticket === latest) setResolved({ key: path, url: null });
        });
    };

    mint();
    const timer = setInterval(mint, REFRESH_MS);
    const subscription = AppState.addEventListener('change', (state) => {
      // On resume the URL on screen may have expired while the app slept. Ask
      // again: the cache answers a quick app switch without a request, and
      // mints a fresh URL only for one that is near or past expiry. A failed
      // mint is never cached, so a broken image retries here at once.
      if (state === 'active') mint();
    });

    // A replaced object keeps its path (a logo is overwritten at `<group>/logo.<ext>`),
    // so the key does not change and nothing above would ask again. The upload
    // invalidates the cached URL; hearing that, ask now, so every screen showing
    // the image swaps to the new one instead of keeping the old until a remount.
    const unsubscribe = signedUrls.subscribe((key) => {
      if (key === null || key.endsWith(`|${path}`)) mint();
    });

    return () => {
      active = false;
      clearInterval(timer);
      subscription.remove();
      unsubscribe();
    };
  }, [path, resolve]);

  return resolved.key === path ? resolved.url : null;
}
