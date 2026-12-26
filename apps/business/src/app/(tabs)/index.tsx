/**
 * Home of Waves Business: the companies the viewer belongs to. On a cold start the company
 * they were last in opens straight away, under the splash.
 */
import { useEffect, useState } from 'react';

import { CompanyList } from '@/components/company/CompanyList';
import { useGroups, useHomeSummary } from '@/data/hooks';
import { useViewerId } from '@/lib/auth';
import { useViewerCompanyIds } from '@/lib/useCompanyTab';
import { useColdStartSpace } from '@/lib/useSpaces';

/** A mirror that never answers must not strand the launch on the splash. */
const HYDRATE_CAP_MS = 2500;

export default function Home() {
  const viewerId = useViewerId();
  const groups = useGroups();
  const summary = useHomeSummary(viewerId);
  const companyIds = useViewerCompanyIds();
  const [gaveUp, setGaveUp] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setGaveUp(true), HYDRATE_CAP_MS);
    return () => clearTimeout(id);
  }, []);
  const hydrating = groups.isLoading || summary.isLoading || summary.viewerUnknown;
  // Nothing read yet, or nothing in the mirror while the first sync is still out: not "no companies".
  const unknown = hydrating || (companyIds.length === 0 && summary.pendingFirstSync);
  const holding = useColdStartSpace(!unknown || gaveUp, companyIds, hydrating && !gaveUp);
  if (holding) return null;
  return <CompanyList loading={unknown && !gaveUp} />;
}
