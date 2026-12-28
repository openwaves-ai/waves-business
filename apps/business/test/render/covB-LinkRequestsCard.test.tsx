// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { STRINGS_BY_LANGUAGE } from '@/i18n';
import { LinkRequestsCard } from '@/components/LinkRequestsCard';
import { mount } from './covB-dom';

type Opts = { onSuccess: (v: unknown) => void; onError: (e: unknown) => void };
const env = vi.hoisted(() => ({
  mutation: () => ({
    isPending: false,
    mutate: (vars: unknown, o: Opts) => {
      env.calls.push(vars);
      if (env.fail) o.onError(new Error('boom'));
      else o.onSuccess(env.verdict);
    },
  }),
  asks: [] as unknown[],
  family: [] as unknown[],
  verdict: { ok: true } as unknown,
  fail: false,
  flush: vi.fn(async () => undefined),
  expect: vi.fn(),
  calls: [] as unknown[],
}));

vi.mock('@/data/hooks', () => ({
  useMyMemberLinks: () => ({ data: env.asks }),
  useMyFamilyInvites: () => ({ data: env.family }),
  useDecideMemberLink: env.mutation,
  useAnswerGroupInvite: env.mutation,
  useAnswerFamilyInvite: env.mutation,
}));
vi.mock('@/sync', () => ({ useSync: () => ({ flush: env.flush }) }));
vi.mock('@/lib/groupArrival', () => ({ expectGroup: env.expect }));
vi.mock('@/components/PersonAvatar', () => ({ PersonAvatar: () => null }));

const en = STRINGS_BY_LANGUAGE.en;

beforeEach(() => {
  env.asks = [];
  env.family = [];
  env.verdict = { ok: true };
  env.fail = false;
  env.calls = [];
  vi.clearAllMocks();
});

describe('LinkRequestsCard', () => {
  it('draws nothing on Home when nothing waits, and says so on its own screen', async () => {
    const home = await mount(<LinkRequestsCard />);
    expect(home.text()).toBe('');
    await home.unmount();
    const screen = await mount(<LinkRequestsCard showEmpty />);
    expect(screen.text()).toBe(en.link.empty);
    await screen.unmount();
  });

  it('accepts a member link and shows the joined note', async () => {
    env.asks = [
      { id: 'l1', kind: 'link', group_name: 'Goa', requester_name: 'Madan', ghost_name: 'Renny' },
    ];
    const m = await mount(<LinkRequestsCard />);
    expect(m.text()).toContain(en.link.cardTitle);
    expect(m.text()).toContain('Renny');
    await m.press(en.link.accept);
    expect(env.calls).toEqual([{ requestId: 'l1', accept: true }]);
    expect(m.text()).toContain('Goa');
    await m.press(en.link.notMe);
    expect(m.text()).toContain(en.link.declined);
    env.verdict = { ok: false, reason: 'NOT_PENDING' };
    await m.press(en.link.accept);
    env.fail = true;
    await m.press(en.link.accept);
    expect(m.text()).not.toContain(en.link.declined);
    await m.unmount();
  });

  it('a link with no names falls back to placeholders', async () => {
    env.asks = [{ id: 'l2', kind: 'link' }];
    const m = await mount(<LinkRequestsCard />);
    expect(m.text()).toContain(en.misc.someone);
    await m.unmount();
  });
});
