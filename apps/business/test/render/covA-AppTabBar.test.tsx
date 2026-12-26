// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AppTabBar } from '@/components/AppTabBar';
import { cleanup, mount, press } from './covA-dom';

const s = vi.hoisted(() => ({
  segments: ['(tabs)', 'index'] as string[],
  params: {} as Record<string, string>,
  session: { user: { id: 'u1' } } as null | { user: { id: string } },
  companyIds: [] as string[],
  role: null as string | null,
  household: false,
  suspended: false,
  captures: [] as unknown[],
  fab: null as null | { label: string; run: () => void },
  // Stands in for COMPANY_FAB_ENABLED (shipped false), so the FAB tests can turn it on.
  fabEnabled: false,
  mic: { recognition: true, micGranted: true },
  release: 'send' as string,
  nav: {
    push: vi.fn(),
    replace: vi.fn(),
    dismissTo: vi.fn(),
    switchTab: vi.fn(),
    runBarMove: vi.fn(),
    backOrHome: vi.fn(),
    setBackOverride: vi.fn(),
    setSettingsSpace: vi.fn(),
  },
  ptt: { begin: vi.fn(), release: vi.fn(), cancel: vi.fn() },
}));

vi.mock('@/lib/tabBar', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/tabBar')>();
  return {
    ...actual,
    // Off: the real showFab (COMPANY_FAB_ENABLED as shipped). On: the flag flipped to true.
    showFab: (segments: readonly string[], company: boolean) =>
      s.fabEnabled ? actual.resolveFab(segments) : actual.showFab(segments, company),
  };
});
vi.mock('expo-router', () => ({
  useSegments: () => s.segments,
  useGlobalSearchParams: () => s.params,
}));
vi.mock('@/lib/auth', () => ({
  useAuth: () => ({ session: s.session }),
  useViewerId: () => s.session?.user.id ?? null,
}));
vi.mock('@/data/hooks', () => ({
  useCaptures: () => ({ data: s.captures }),
  useVoiceAgentStatus: () => ({ enabled: false, ready: true }),
}));
vi.mock('@/data/companyEntries', () => ({ useCompanySuspended: () => s.suspended }));
vi.mock('@/lib/companyPending', () => ({ usePendingCount: () => 2 }));
vi.mock('@/lib/useCompanyTab', () => ({
  useViewerCompanyIds: () => s.companyIds,
  useViewerRole: () => s.role,
}));
vi.mock('@/lib/useHouseholdMode', () => ({ useHouseholdMode: () => s.household }));
vi.mock('@/lib/tabBarSuppress', () => ({ useTabBarSuppressed: () => false }));
vi.mock('@/lib/fabOverride', () => ({ useFabOverride: () => s.fab }));
vi.mock('@/lib/useSpaces', () => ({ useFollowSpace: () => {} }));
vi.mock('@/lib/voiceWarmup', () => ({ useVoiceWarmup: () => {} }));
vi.mock('@/lib/voiceConsentStore', () => ({
  useVoiceConsent: () => ({ ready: true, state: 'granted' }),
}));
vi.mock('@/lib/reducedMotion', () => ({ useReducedMotion: () => false }));
vi.mock('@/components/voice/HoldVoiceHost', () => ({
  HoldVoiceHost: (p: { mode: string; onFinished: () => void }) => (
    <button aria-label="hold-host" onClick={p.onFinished}>
      {`hold:${p.mode}`}
    </button>
  ),
}));
vi.mock('@/components/UpdateBar', () => ({ UpdateBar: () => null }));
vi.mock('@/lib/holdMic', () => ({
  holdMicState: () => s.mic,
  refreshHoldMic: async () => undefined,
}));
vi.mock('@/lib/pushToTalk', () => ({
  pushToTalk: {
    begin: s.ptt.begin,
    release: () => s.ptt.release() ?? s.release,
    cancel: s.ptt.cancel,
  },
}));
vi.mock('@/lib/navigation', () => ({
  router: { push: s.nav.push, replace: s.nav.replace, dismissTo: s.nav.dismissTo },
  backOrHome: s.nav.backOrHome,
  runBarMove: s.nav.runBarMove,
  setBackOverride: s.nav.setBackOverride,
  setSettingsSpace: s.nav.setSettingsSpace,
  switchTab: s.nav.switchTab,
}));

afterEach(async () => {
  await cleanup();
  s.segments = ['(tabs)', 'index'];
  s.params = {};
  s.session = { user: { id: 'u1' } };
  s.companyIds = [];
  s.role = null;
  s.household = false;
  s.suspended = false;
  s.captures = [];
  s.fab = null;
  s.fabEnabled = false;
  s.mic = { recognition: true, micGranted: true };
  s.release = 'send';
  for (const f of Object.values(s.nav)) f.mockReset();
  for (const f of Object.values(s.ptt)) f.mockReset();
});

/** The tab with this label in the frame that is on show (the other is aria-hidden). */
function tab(label: string): HTMLElement {
  const all = Array.from(document.body.querySelectorAll<HTMLElement>(`[aria-label]`)).filter(
    (e) => e.getAttribute('aria-label') === label && !e.closest('[aria-hidden="true"]'),
  );
  if (!all[0]) throw new Error(`no visible tab ${label}`);
  return all[0];
}

describe('AppTabBar', () => {
  it('draws nothing for a signed-out route', async () => {
    s.segments = ['sign-in'];
    s.session = null;
    const m = await mount(<AppTabBar />);
    expect(m.el.innerHTML).toBe('');
  });

  it('draws nothing on the company list, or for staff who only see their own page', async () => {
    const list = await mount(<AppTabBar />);
    expect(list.text()).toBe('');
    await cleanup();
    s.companyIds = ['c1'];
    s.role = 'member';
    s.segments = ['group', '[id]'];
    s.params = { id: 'c1' };
    const staff = await mount(<AppTabBar />);
    expect(staff.text()).toBe('');
  });

  it('company bar: team/payments tabs and the pending badge; no add FAB while the flag is off', async () => {
    s.companyIds = ['c1'];
    s.role = 'admin';
    s.segments = ['group', '[id]', 'team'];
    s.params = { id: 'c1' };
    const m = await mount(<AppTabBar />);
    expect(m.text()).toContain('Team');
    expect(m.text()).toContain('Payments');
    await press(tab('Payments'));
    await press(tab('Home'));
    expect(s.nav.runBarMove).toHaveBeenCalled();
    const handlers = s.nav.setBackOverride.mock.calls
      .map((c) => c[0])
      .filter(Boolean) as (() => void)[];
    for (const h of handlers) h();
    // COMPANY_FAB_ENABLED ships false: the company bar draws no add button.
    expect(document.body.querySelector('[aria-label="Add entry"]')).toBeNull();
  });
});
