/** The clock on a dashboard: light over the photo on a phone, the theme's ink on a tablet, where it sits over the side bar. */
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ScenicScreen } from '@/components/hero/ScenicScreen';
import * as H from './covC-harness';
import { html } from './render';

vi.mock('react', async (orig) => (await import('./covC-harness')).patchReact(await orig()));
vi.mock('react-native', async (orig) =>
  (await import('./covC-harness')).patchRN(await orig(), await vi.importActual('react')),
);
vi.mock('@shopify/flash-list', () => ({ FlashList: () => null }));
vi.mock('expo-blur', () => ({ BlurTargetView: () => null }));
const rail = vi.hoisted(() => ({ on: false }));
vi.mock('@waves/ui', async (orig) => ({
  ...(await orig<object>()),
  useTabBarAtSide: () => rail.on,
  useTabBarClearance: () => 0,
}));
const statusBar = vi.hoisted(() => vi.fn());
vi.mock('@/components/ScenicScreenHero', () => ({ useHeroStatusBar: statusBar }));

const draw = (scheme?: 'dark') =>
  html(
    <ScenicScreen background={() => null} header={() => null} card={() => null}>
      {null}
    </ScenicScreen>,
    scheme,
  );

describe('dashboard status bar', () => {
  beforeEach(() => {
    H.reset();
    statusBar.mockClear();
    rail.on = false;
  });

  it('is light over the photo on a phone', () => {
    draw();
    expect(statusBar).toHaveBeenLastCalledWith('light');
  });

  it('is dark beside the light side bar on a tablet, and light in the dark theme', () => {
    rail.on = true;
    draw();
    expect(statusBar).toHaveBeenLastCalledWith('dark');
    draw('dark');
    expect(statusBar).toHaveBeenLastCalledWith('light');
  });
});
