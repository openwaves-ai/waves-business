'use client';

/**
 * The open business's own menu: a labelled list in the side bar on a computer or a tablet held
 * sideways, five tabs along the bottom on anything narrower. Employees and vendors get neither;
 * they have one screen.
 */

import { useMemo, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import {
  CalendarCheck,
  Folder,
  HardHat,
  House,
  ListChecks,
  MapPin,
  MoreHorizontal,
  ReceiptIndianRupee,
  Store,
  UserRound,
  Users,
  Wallet,
  type LucideIcon,
} from 'lucide-react';

import { materialiseGroup, materialiseMembers } from '@waves/core';

import { useStrings } from '@/i18n-context';
import { useAuth } from '@/lib/auth';
import { barTabFor, type BarTab } from '@/lib/company/barTab';
import { filesStrings } from '@/lib/company/b57Strings';
import { useLocalized } from '@/lib/company/localized';
import { NAV_PATH, navKeyFor, sideNavKeys, type NavKey } from '@/lib/company/sideNav';
import { startStrings } from '@/lib/company/startStrings';
import { NO_QUEUE, useSync } from '@/lib/sync';

const ICON: Record<NavKey, LucideIcon> = {
  home: House,
  people: Users,
  attendance: CalendarCheck,
  tasks: ListChecks,
  clients: UserRound,
  bills: ReceiptIndianRupee,
  payments: Wallet,
  wages: HardHat,
  vendors: Store,
  sites: MapPin,
  files: Folder,
  more: MoreHorizontal,
};

/** The business in the address bar, or null on every other page. */
export function companyIdOf(pathname: string | null): string | null {
  return pathname?.match(/^\/c\/([^/]+)/)?.[1] ?? null;
}

/** Name and role only: the full company view fetches the directory, which a menu does not need. */
export function useCompanyRole(groupId: string) {
  const { mirror } = useSync();
  const { profileId } = useAuth();
  return useMemo(() => {
    const group = materialiseGroup(mirror, NO_QUEUE, groupId) as
      { name?: string | null } | undefined;
    const me = materialiseMembers(mirror, NO_QUEUE, { groupId }).find(
      (m) => profileId && m.profile_id === profileId && !m.left_at,
    );
    return {
      name: group?.name ?? '',
      owner: me?.role === 'admin',
      admin: me?.role === 'admin' || me?.role === 'manager',
    };
  }, [mirror, profileId, groupId]);
}

export function CompanySideNav({ groupId }: { groupId: string }) {
  const { t } = useStrings();
  const s = useLocalized(startStrings);
  const files = useLocalized(filesStrings);
  const role = useCompanyRole(groupId);
  const pathname = usePathname();
  const params = useSearchParams();
  if (!role.admin) return null;

  const base = `/c/${groupId}`;
  const open = navKeyFor(pathname, base, params?.get('seg') ?? null);
  const label: Record<NavKey, string> = {
    home: t.company.nav.overview,
    people: t.company.nav.team,
    attendance: s.attendance,
    tasks: s.tasks,
    clients: t.company.more.clients,
    bills: t.company.more.bills,
    payments: t.company.nav.payments,
    wages: t.company.more.wages,
    vendors: t.company.more.vendors,
    sites: s.sites,
    files: files.title,
    more: t.company.nav.more,
  };
  return (
    <div className="side-recent" role="group" aria-label={t.company.nav.label}>
      <div className="side-label">{role.name}</div>
      {sideNavKeys(role.owner).map((key) => {
        const Icon = ICON[key];
        return (
          <Link
            key={key}
            href={`${base}${NAV_PATH[key]}`}
            className="side-link side-group"
            data-tip={label[key]}
            aria-label={label[key]}
            aria-current={open === key ? 'page' : undefined}
          >
            <span className="side-ico" aria-hidden>
              <Icon size={18} strokeWidth={1.75} />
            </span>
            <span className="side-text">{label[key]}</span>
          </Link>
        );
      })}
    </div>
  );
}

const TAB_ICON: Record<BarTab, LucideIcon> = {
  home: House,
  team: Users,
  payments: Wallet,
  vendors: Store,
  more: MoreHorizontal,
};

/** The phone's five tabs; `fallback` is drawn for people whose business is a single screen. */
export function CompanyTabs({ groupId, fallback }: { groupId: string; fallback: ReactNode }) {
  const { t } = useStrings();
  const role = useCompanyRole(groupId);
  const pathname = usePathname();
  if (!role.admin) return fallback;

  const base = `/c/${groupId}`;
  const open = barTabFor(pathname, base);
  const tabs: { key: BarTab; path: string; label: string }[] = [
    { key: 'home', path: '', label: t.company.nav.overview },
    { key: 'team', path: '/team', label: t.company.nav.team },
    { key: 'payments', path: '/payments', label: t.company.nav.payments },
    { key: 'vendors', path: '/vendors', label: t.company.more.vendors },
    { key: 'more', path: '/more', label: t.company.nav.more },
  ];
  return tabs.map(({ key, path, label }) => {
    const Icon = TAB_ICON[key];
    return (
      <Link
        key={key}
        href={`${base}${path}`}
        className="tab-link"
        aria-current={open === key ? 'page' : undefined}
      >
        <Icon size={22} strokeWidth={1.75} aria-hidden />
        <span>{label}</span>
      </Link>
    );
  });
}
