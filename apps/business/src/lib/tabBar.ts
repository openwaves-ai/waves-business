/**
 * The rules the root bottom bar follows, kept pure so they can be tested.
 *
 * The bar is rendered once over the whole navigation stack (see `AppTabBar`),
 * and two questions decide what it does on any given screen: should it show at
 * all, and which destination reads as current. Both are a function
 * of the route segments alone, so they live here away from the component.
 */

/**
 * Leaf or root route names the bar hides on: the full-screen camera and the
 * rise-from-bottom modals (which own their own footer actions), and the
 * signed-out screens, which are not part of the app proper.
 */
export const TAB_BAR_HIDDEN_ROUTES: ReadonlySet<string> = new Set([
  'welcome',
  'sign-in',
  'sign-up',
  'phone',
  'verify-email',
  'start',
  'join',
  'r',
  'language',
  'capture',
  'contact-picker',
  // Full-screen pickers with a confirm button anchored to the bottom: under the
  // bar that button is hidden and nobody can add anyone.
  'contacts',
  'add-from-another-group',
  'scan',
  'new-group',
  'new-company',
  'add-expense',
  'settle',
  'invite',
  'itemize',
  'voice',
  'entry',
]);

export interface TabBarState {
  /** True when the bar should not render on this route at all. */
  readonly hidden: boolean;
  /**
   * The destination key that reads as current, or '' when nothing is current
   * (settings and other non-destinations).
   */
  readonly activeKey: string;
}

/**
 * Resolve the bar's state from the current route segments.
 *
 * `signedOut` wins first: the bar belongs to the app proper, which needs a
 * session, so a person with no account never sees it — not on the auth screens,
 * and not on the one public page they can still reach signed-out (the privacy
 * policy, opened from the login legal line). Once they are in, that same privacy
 * page — now reached from Settings — keeps the bar like any other settings page.
 *
 * Then `hidden`: a modal or the camera or a signed-out screen shows no bar.
 * Otherwise tabs select themselves; groups and Activity select Home.
 */
export function resolveTabBar(segments: readonly string[], signedOut = false): TabBarState {
  if (signedOut) {
    return { hidden: true, activeKey: '' };
  }

  const root = segments[0] ?? '';
  const leaf = segments[segments.length - 1] ?? '';

  if (TAB_BAR_HIDDEN_ROUTES.has(root) || TAB_BAR_HIDDEN_ROUTES.has(leaf)) {
    return { hidden: true, activeKey: '' };
  }

  let activeKey = '';
  if (root === '(tabs)') activeKey = segments[1] ?? 'index';
  // The Groups tab is the root `groups` screen (not a (tabs) child), and a group belongs to it.
  // Activity and actions belong to Home; settings and other routes select nothing.
  if (root === 'groups' || root === 'group') activeKey = 'groups';
  if (root === 'activity' || root === 'actions') activeKey = 'index';

  return { hidden: false, activeKey };
}
