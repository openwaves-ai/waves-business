'use client';

/**
 * The frame every signed-in page sits in.
 *
 * A dark rail on the left carrying the brand and the destinations, a light
 * canvas beside it, and a top bar with search, the one primary action, the
 * theme switch and the account. Below 1024px the rail is replaced by a bottom
 * tab bar — the same shape the phone uses, and the width most invite links are
 * opened at.
 *
 * Two things this file used to get wrong, both worth naming so they do not come
 * back:
 *
 * **The icons were emoji.** 👥, 📈, 🙂, 🔑. They render differently on every
 * operating system, cannot take the row's colour, and sit off the baseline.
 * They are stroked icons now, sized on the design system's icon scale and
 * inheriting `currentColor`, so the rail reads as one object.
 *
 * **The top bar repeated the page's name** while the stylesheet hid the page's
 * own `<h1>`. The heading belongs to the page — it is the top of its hierarchy
 * and the thing a screen reader lands on — so the bar carries the brand and the
 * tools instead, and every page says its own name.
 *
 * **Everything in the bar sat at its start**, in source order, leaving the
 * right half of a desktop bar empty and the search box pinned to a width that
 * clipped its own placeholder. Search takes the room now, and the actions are
 * a group at the far end.
 */

import {
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState,
  ViewTransition,
  type ReactNode,
} from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Building2,
  Keyboard,
  LogOut,
  Monitor,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Search,
  Settings as SettingsIcon,
  Sun,
  type LucideIcon,
} from 'lucide-react';

import { useStrings } from '@/i18n-context';
import { initialOf } from '@/lib/memberLabel';
import { THEME_HIDDEN, useTheme, type ThemeChoice } from '@/lib/theme';
import { WaveMark } from '@/components/WaveMark';
import { CompanySideNav, CompanyTabs, companyIdOf } from '@/components/company/CompanyNav';
import { CommandPalette, ShortcutsSheet } from '@/components/CommandPalette';
import { shellStrings } from '@/i18n-shell';
import { paletteData, type PaletteData } from '@/lib/paletteData';
import { toggleRail, useRailCollapsed } from '@/lib/railState';
import { useShortcuts, useShortcutsEnabled, type ShortcutHandlers } from '@/lib/shortcuts';

export enum Section {
  Companies = 'companies',
  /**
   * The developer console and the OAuth consent screens.
   *
   * Still a section — those pages render inside the shell and have to tell it
   * which row they belong to — but no longer a *row*. Nothing in the navigation
   * points at `/developers` any more: it is a place you arrive at because an
   * application sent you there to be asked for consent, or because you went
   * looking for it, not one every person is offered on every screen.
   */
  Developers = 'developers',
  Settings = 'settings',
}

/** The icon scale from the design system, so a glyph is never a bare number. */
const RAIL_ICON = 20;
const BAR_ICON = 18;
const TAB_ICON = 22;

interface Destination {
  key: Section;
  label: string;
  href: string;
  Icon: LucideIcon;
}

export function Shell({
  current,
  profileId,
  userName,
  avatarUrl,
  isGuest,
  onSignOut,
  children,
}: {
  current: Section;
  profileId: string;
  userName: string;
  avatarUrl: string | null;
  isGuest: boolean;
  onSignOut: () => void;
  children: ReactNode;
}) {
  const { t, language } = useStrings();
  const s = shellStrings(language);
  const router = useRouter();
  const pathname = usePathname();

  const companies: Destination = {
    key: Section.Companies,
    label: t.company.list.title,
    href: '/companies',
    Icon: Building2,
  };
  const settings: Destination = {
    key: Section.Settings,
    label: t.settings.title,
    href: '/settings',
    Icon: SettingsIcon,
  };
  const nav = [companies];
  const tabs = [companies, settings];
  const companyId = companyIdOf(pathname);

  const collapsed = useRailCollapsed();

  const [paletteOpen, setPaletteOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const enabled = useShortcutsEnabled();
  const handlers = useMemo<ShortcutHandlers>(
    () => ({
      palette: () => setPaletteOpen(true),
      help: () => setHelpOpen(true),
      newCompany: () => router.push('/companies/new'),
      go: (to) =>
        router.push(
          {
            home: '/companies',
            settings: '/settings',
          }[to],
        ),
    }),
    [router],
  );
  useShortcuts(handlers, enabled);

  const railTip = useRailTip();
  const [recent, setRecent] = useState<PaletteData['companies']>([]);
  // The open business heads its own menu; the list below it is for switching.
  const others = recent.filter((g) => g.id !== companyId);
  useEffect(() => {
    let live = true;
    paletteData(profileId)
      .then((d) => live && setRecent(d.companies.slice(0, 5)))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [profileId]);

  const appTabs = tabs.map(({ key, label, href, Icon }) => (
    <Link
      key={key}
      href={href}
      className="tab-link"
      aria-current={key === current ? 'page' : undefined}
    >
      <Icon size={TAB_ICON} strokeWidth={1.75} aria-hidden />
      <span>{label}</span>
    </Link>
  ));

  return (
    <div className="app" data-rail={collapsed ? 'collapsed' : 'open'}>
      {/* First thing a keyboard reaches: jump past the rail to the page. */}
      <a className="skip-link" href="#main">
        {t.a11y.skipToContent}
      </a>
      <div className="app-shell">
        <aside className="sidebar" {...railTip.handlers}>
          <Link
            href="/"
            className="side-brand"
            aria-label="Waves Business"
            data-tip="Waves Business"
          >
            <span className="brand-mark" aria-hidden>
              <WaveMark size={20} />
            </span>
            <span className="side-text">Waves Business</span>
          </Link>

          <nav className="side-nav" aria-label={s.mainNav}>
            {nav.map(({ key, label, href, Icon }) => (
              <Link
                key={key}
                href={href}
                className="side-link"
                data-tip={label}
                aria-label={label}
                aria-current={key === current && !companyId ? 'page' : undefined}
              >
                <span className="side-ico" aria-hidden>
                  <Icon size={RAIL_ICON} strokeWidth={1.75} />
                </span>
                <span className="side-text">{label}</span>
              </Link>
            ))}

            {companyId ? (
              <Suspense fallback={null}>
                <CompanySideNav groupId={companyId} />
              </Suspense>
            ) : null}

            {others.length > 0 ? (
              <div className="side-recent" role="group" aria-label={t.company.list.title}>
                <div className="side-label">{t.company.list.title}</div>
                {others.map((g) => (
                  <Link
                    key={g.id}
                    href={`/c/${g.id}`}
                    className="side-link side-group"
                    data-tip={g.name}
                    aria-label={g.name}
                    aria-current={pathname === `/c/${g.id}` ? 'page' : undefined}
                  >
                    <span className="side-ico side-emoji" aria-hidden>
                      {g.emoji ?? '🏢'}
                    </span>
                    <span className="side-text">{g.name}</span>
                  </Link>
                ))}
              </div>
            ) : null}
          </nav>

          <div className="side-foot">
            {[settings].map(({ key, label, href, Icon }) => (
              <Link
                key={key}
                href={href}
                className="side-link"
                data-tip={label}
                aria-label={label}
                aria-current={key === current ? 'page' : undefined}
              >
                <span className="side-ico" aria-hidden>
                  <Icon size={RAIL_ICON} strokeWidth={1.75} />
                </span>
                <span className="side-text">{label}</span>
              </Link>
            ))}
            <button
              type="button"
              className="side-link side-toggle"
              onClick={toggleRail}
              aria-label={collapsed ? s.expandRail : s.collapseRail}
              data-tip={collapsed ? s.expandRail : s.collapseRail}
            >
              <span className="side-ico" aria-hidden>
                {collapsed ? (
                  <PanelLeftOpen size={RAIL_ICON} strokeWidth={1.75} />
                ) : (
                  <PanelLeftClose size={RAIL_ICON} strokeWidth={1.75} />
                )}
              </span>
              <span className="side-text">{s.collapseRail}</span>
            </button>
          </div>
        </aside>

        <div className="main-col">
          <header className="topbar">
            {/* On a narrow screen the business's tabs take the bottom bar, so the mark is the
                way back to the list of businesses. */}
            <Link href="/companies" className="brand only-narrow" aria-label={companies.label}>
              <span className="brand-mark" aria-hidden>
                <WaveMark size={20} />
              </span>
            </Link>

            {/* Not a text field: a button that opens the palette, so the box
                never pretends to filter the page behind it. */}
            <button
              type="button"
              className="search search-trigger"
              onClick={() => setPaletteOpen(true)}
              aria-label={s.search}
              aria-keyshortcuts="Control+K Meta+K"
            >
              <Search size={BAR_ICON} strokeWidth={1.75} aria-hidden />
              <span className="search-text">{s.searchHint}</span>
              <kbd className="search-kbd" aria-hidden>
                ⌘K
              </kbd>
            </button>

            <div className="topbar-tools">
              {/* The one primary action on every screen. */}
              <Link
                href="/companies/new"
                className="btn brand topbar-action"
                title={`${t.company.list.create} (N)`}
                aria-label={t.company.list.create}
                aria-keyshortcuts="N"
              >
                <Plus size={BAR_ICON} strokeWidth={2.25} aria-hidden />
                <span className="topbar-action-label">{t.company.list.create}</span>
              </Link>

              {THEME_HIDDEN ? null : <ThemeSwitch />}

              <button
                type="button"
                className="icon-btn only-wide"
                onClick={() => setHelpOpen(true)}
                aria-label={s.shortcutsTitle}
                title={`${s.shortcutsTitle} (?)`}
              >
                <Keyboard size={BAR_ICON} strokeWidth={1.75} aria-hidden />
              </button>

              <Account
                userName={userName}
                avatarUrl={avatarUrl}
                isGuest={isGuest}
                onSignOut={onSignOut}
              />
            </div>
          </header>

          <ViewTransition default="none" enter="page" exit="page">
            <ViewTransition default="page">
              <main id="main">{children}</main>
            </ViewTransition>
          </ViewTransition>
        </div>
      </div>

      {railTip.tip}
      <nav className="bottombar" aria-label={s.mainNav}>
        {companyId ? <CompanyTabs groupId={companyId} fallback={appTabs} /> : appTabs}
      </nav>

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        profileId={profileId}
      />
      <ShortcutsSheet open={helpOpen} onClose={() => setHelpOpen(false)} />
    </div>
  );
}

/**
 * A tooltip for the icon-only rail. One element for the whole rail, positioned
 * from the link under the pointer or keyboard focus (the rail scrolls, so a
 * pseudo-element would be clipped). It only appears where the label is hidden,
 * is dismissed with Escape, and the links carry their own aria-label.
 */
function useRailTip() {
  const [tip, setTip] = useState<{
    text: string;
    top: number;
    side: 'left' | 'right';
    at: number;
  } | null>(null);
  const show = (target: EventTarget | null) => {
    const link = (target as HTMLElement | null)?.closest?.<HTMLElement>('[data-tip]');
    const text = link?.dataset.tip;
    const label = link?.querySelector<HTMLElement>('.side-text');
    // A visible label is its own tooltip.
    if (!link || !text || (label && getComputedStyle(label).display !== 'none'))
      return setTip(null);
    const rect = link.getBoundingClientRect();
    const rtl = getComputedStyle(link).direction === 'rtl';
    setTip({
      text,
      top: rect.top + rect.height / 2,
      side: rtl ? 'right' : 'left',
      at: rtl ? window.innerWidth - rect.left + 8 : rect.right + 8,
    });
  };
  const hide = () => setTip(null);
  useEffect(() => {
    if (!tip) return;
    const key = (event: KeyboardEvent) => event.key === 'Escape' && setTip(null);
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, [tip]);
  return {
    handlers: {
      onMouseOver: (event: React.MouseEvent) => show(event.target),
      onMouseLeave: hide,
      onFocus: (event: React.FocusEvent) => {
        if ((event.target as HTMLElement).matches(':focus-visible')) show(event.target);
      },
      onBlur: hide,
    },
    tip: tip ? (
      <div
        role="tooltip"
        className="rail-tip"
        style={{ top: tip.top, [tip.side === 'left' ? 'left' : 'right']: tip.at }}
      >
        {tip.text}
      </div>
    ) : null,
  };
}

/**
 * Light, dark, or the machine's own setting — cycled in that order by one
 * button, because three radio buttons in a top bar is three too many. The glyph
 * is what the *next* press gives you, and the label says so out loud.
 */
function ThemeSwitch() {
  const { t } = useStrings();
  const { choice, setChoice } = useTheme();

  const order = ['system', 'light', 'dark'] as const satisfies readonly ThemeChoice[];
  const next = order[(order.indexOf(choice) + 1) % order.length] ?? 'system';
  const Icon = choice === 'light' ? Sun : choice === 'dark' ? Moon : Monitor;
  const label =
    choice === 'light' ? t.theme.light : choice === 'dark' ? t.theme.dark : t.theme.system;

  return (
    <button
      type="button"
      className="icon-btn"
      onClick={() => setChoice(next)}
      aria-label={`${t.theme.label}: ${label}`}
      title={`${t.theme.label}: ${label}`}
    >
      <Icon size={BAR_ICON} strokeWidth={1.75} aria-hidden />
    </button>
  );
}

function Account({
  userName,
  avatarUrl,
  isGuest,
  onSignOut,
}: {
  userName: string;
  avatarUrl: string | null;
  isGuest: boolean;
  onSignOut: () => void;
}) {
  const { t } = useStrings();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onPointer(event: MouseEvent) {
      if (root.current && !root.current.contains(event.target as Node)) setOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false);
    }
    document.addEventListener('mousedown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const initial = initialOf(userName);

  return (
    <div ref={root} className="acct">
      <button
        type="button"
        className="acct-button"
        onClick={() => setOpen((was) => !was)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={userName}
      >
        <span className="avatar" aria-hidden>
          {avatarUrl ? (
            // Google's avatar CDN, a small round photo — next/image would need
            // every provider host allow-listed to render one <img>.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={avatarUrl} alt="" />
          ) : (
            initial
          )}
        </span>
      </button>

      {open ? (
        <div role="menu" className="acct-menu">
          <div className="acct-who">
            <span className="acct-name">{userName}</span>
            {isGuest ? <span className="acct-role">{t.dash.guestLabel}</span> : null}
          </div>

          <Link
            href="/settings"
            className="acct-item"
            role="menuitem"
            onClick={() => setOpen(false)}
          >
            <SettingsIcon size={BAR_ICON} strokeWidth={1.75} aria-hidden />
            {t.settings.title}
          </Link>
          <button
            type="button"
            className="acct-item"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onSignOut();
            }}
          >
            <LogOut size={BAR_ICON} strokeWidth={1.75} aria-hidden />
            {t.dash.signOut}
          </button>
        </div>
      ) : null}
    </div>
  );
}
