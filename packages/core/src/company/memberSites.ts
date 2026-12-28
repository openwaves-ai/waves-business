/**
 * Who works on which site, read from `materialiseProjectMembers` (employee id -> site ids).
 * An attendance mark itself holds no site, so Attendance goes by where the person is assigned.
 */
type SitesByMember = ReadonlyMap<string, readonly string[]>;

export function isOnSite(memberId: string, siteId: string, onSites: SitesByMember): boolean {
  return (onSites.get(memberId) ?? []).includes(siteId);
}

/** "Airport, Mall": the sites a person is assigned to, in the sites' own order; '' for none. */
export function memberSiteNames(
  memberId: string,
  sites: readonly { readonly id: string; readonly name: string }[],
  onSites: SitesByMember,
): string {
  return sites
    .filter((s) => isOnSite(memberId, s.id, onSites))
    .map((s) => s.name)
    .join(', ');
}
