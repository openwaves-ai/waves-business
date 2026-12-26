/** The business menu: which screens the side bar and the bottom bar offer, and which one is open. */

export type NavKey =
  | 'home'
  | 'people'
  | 'attendance'
  | 'tasks'
  | 'clients'
  | 'bills'
  | 'payments'
  | 'wages'
  | 'vendors'
  | 'sites'
  | 'files'
  | 'more';

/** Side bar order. Everything else stays under More. */
export function sideNavKeys(owner: boolean): NavKey[] {
  return [
    'home',
    'people',
    'attendance',
    'tasks',
    'clients',
    'bills',
    'payments',
    'wages',
    'vendors',
    ...(owner ? (['sites'] as const) : []),
    'files',
    'more',
  ];
}

export const NAV_PATH: Readonly<Record<NavKey, string>> = {
  home: '',
  people: '/team?seg=people',
  attendance: '/team?seg=attendance',
  tasks: '/team?seg=work',
  clients: '/clients',
  bills: '/bills',
  payments: '/payments',
  wages: '/wages',
  vendors: '/vendors',
  sites: '/budgets',
  files: '/files',
  more: '/more',
};

const KEY_OF: Readonly<Record<string, NavKey>> = {
  '': 'home',
  pending: 'home',
  statement: 'people',
  clients: 'clients',
  inquiries: 'clients',
  followups: 'clients',
  tickets: 'clients',
  bills: 'bills',
  payments: 'payments',
  wages: 'wages',
  vendors: 'vendors',
  budgets: 'sites',
  files: 'files',
  entry: 'payments',
};

/** The menu row a page belongs to; screens with no row of their own light up More. */
export function navKeyFor(pathname: string, base: string, seg: string | null): NavKey | null {
  if (pathname !== base && !pathname.startsWith(`${base}/`)) return null;
  const [first = '', second] = pathname.slice(base.length + 1).split('/');
  if (first === 'team') {
    if (second) return 'more';
    return seg === 'people' ? 'people' : seg === 'work' ? 'tasks' : 'attendance';
  }
  return KEY_OF[first] ?? 'more';
}
