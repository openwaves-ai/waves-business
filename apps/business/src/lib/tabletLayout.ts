/**
 * How the app sits on a tablet: the company's five destinations move from the foot of the screen
 * to its side, and a page keeps a readable width instead of stretching a name and its amount to
 * opposite edges. Pure, so the rule can be tested.
 */

/** Android's own line between a phone and a large screen, on the window's shorter side. */
export const TABLET_MIN = 600;
/** The side bar's width, before the system inset. */
export const RAIL_WIDTH = 96;
/** The widest a page grows: a whole tablet beside the rail, but not a desktop-sized window. */
export const PAGE_MAX_WIDTH = 1200;

/** Pages that draw edge to edge (camera, photos, the doors) and lay themselves out from the window. */
const EDGE_TO_EDGE: ReadonlySet<string> = new Set([
  'welcome',
  'sign-in',
  'sign-up',
  'phone',
  'verify-email',
  'join',
  'intro',
  'scan',
  'voice',
  'paywall',
  'photo-viewer',
]);

/** The rail's full width: the system inset on the leading side is the left one, or right in Arabic. */
export function railWidth(insets: { left: number; right: number }, rtl: boolean): number {
  return RAIL_WIDTH + (rtl ? insets.right : insets.left);
}

/** Decided on the window, not the device: half a split screen is a phone-sized space. */
export function isTabletWindow(width: number, height: number): boolean {
  return Math.min(width, height) >= TABLET_MIN;
}

/** The widest this page may be, or undefined where it takes the whole window. */
export function pageMaxWidth(
  width: number,
  height: number,
  segments: readonly string[],
): number | undefined {
  if (!isTabletWindow(width, height)) return undefined;
  return segments.some((s) => EDGE_TO_EDGE.has(s)) ? undefined : PAGE_MAX_WIDTH;
}
