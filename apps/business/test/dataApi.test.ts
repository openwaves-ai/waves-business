/**
 * The network edge of the data layer: what `data/api.ts` asks the server for,
 * and what it hands back to a screen.
 *
 * Nearly every function here is a thin wrapper, which is exactly why they are
 * worth pinning: a renamed RPC parameter, a dropped `.is('deleted_at', null)` or
 * a bigint sent as a JSON number fails silently in production and only shows up
 * as a wrong number on somebody's phone. Each test states the request the
 * wrapper must make and the shape it must return, and that a refusal from the
 * server surfaces as a thrown Error rather than as empty data.
 *
 * The backend is a recording fake: every `from()` chain is logged as a list of
 * `[method, args]` and resolves to `h.result`; `rpc`, `functions.invoke` and the
 * two auth calls are plain mocks.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { SERVER_FUNCTIONS } from '@waves/core';

import { STRINGS_BY_LANGUAGE } from '@/i18n';

type Op = [string, unknown[]];
type Result = { data: unknown; error: { message: string } | null };

const h = vi.hoisted(() => ({
  chains: [] as { table: string; ops: [string, unknown[]][] }[],
  result: { data: null, error: null } as {
    data: unknown;
    error: { message: string } | null;
  },
  rpc: vi.fn(),
  invoke: vi.fn(),
  updateUser: vi.fn(),
  verifyOtp: vi.fn(),
  putImage: vi.fn(),
  removeImage: vi.fn(),
  imageUrl: vi.fn(),
  sendPhoneCode: vi.fn(),
  attachPhoneCode: vi.fn(),
  uuid: 0,
}));

vi.mock('@/lib/events', () => ({ track: vi.fn(), trackFeature: vi.fn() }));
vi.mock('expo-crypto', () => ({ randomUUID: () => `uuid-${++h.uuid}` }));
vi.mock('expo-localization', () => ({ getLocales: () => [{ languageCode: 'en' }] }));
vi.mock('@/lib/phoneAuth', () => ({
  attachPhoneCode: h.attachPhoneCode,
  sendPhoneCode: h.sendPhoneCode,
}));
vi.mock('@/lib/storage', () => ({
  imageUrl: h.imageUrl,
  putImage: h.putImage,
  removeImage: h.removeImage,
}));
vi.mock('@/lib/backend', () => {
  /** A PostgREST builder: every call is recorded, and awaiting it yields `h.result`. */
  const from = (table: string) => {
    const record = { table, ops: [] as [string, unknown[]][] };
    h.chains.push(record);
    const builder: unknown = new Proxy(
      {},
      {
        get(_target, prop) {
          if (prop === 'then') {
            return (resolve: (v: unknown) => unknown, reject: (e: unknown) => unknown) =>
              Promise.resolve(h.result).then(resolve, reject);
          }
          return (...args: unknown[]) => {
            record.ops.push([String(prop), args]);
            return builder;
          };
        },
      },
    );
    return builder;
  };
  return {
    backendConfigured: true,
    authedRpc: (name: string, ...args: unknown[]) => h.rpc(name, ...args),
    authedAccountRpc: (name: string, ...args: unknown[]) => h.rpc(name, ...args),
    authedMyProfile: (columns: string, id: string, mode: 'single' | 'maybe') => {
      const b = from('waves_my_profile') as Record<string, (...a: unknown[]) => unknown>;
      b.select!(columns);
      b.eq!('id', id);
      return b[mode === 'single' ? 'single' : 'maybeSingle']!();
    },
    backend: {
      schema() {
        return this;
      },
      from,
      rpc: (name: string, ...args: unknown[]) =>
        name === 'waves_my_profile' ? from(name) : h.rpc(name, ...args),
      functions: { invoke: h.invoke },
      auth: { updateUser: h.updateUser, verifyOtp: h.verifyOtp },
    },
  };
});

const api = await import('@/data/api');
const { StaleFxRateError } = await import('@/lib/fxStale');
const en = STRINGS_BY_LANGUAGE.en;

/** The single `from()` chain the call under test made. */
function onlyChain(): { table: string; ops: Op[] } {
  expect(h.chains).toHaveLength(1);
  return h.chains[0]!;
}

/** Names of the builder methods called, in order. */
const opNames = (ops: Op[]) => ops.map(([name]) => name);
const op = (ops: Op[], name: string) => ops.find(([n]) => n === name)?.[1];

const ok = (data: unknown): Result => ({ data, error: null });
const fail = (message: string): Result => ({ data: null, error: { message } });

beforeEach(() => {
  h.chains = [];
  h.result = ok(null);
  h.uuid = 0;
  for (const fn of [
    h.rpc,
    h.invoke,
    h.updateUser,
    h.verifyOtp,
    h.putImage,
    h.removeImage,
    h.imageUrl,
    h.sendPhoneCode,
    h.attachPhoneCode,
  ]) {
    fn.mockReset();
  }
  h.rpc.mockResolvedValue(ok(null));
  h.invoke.mockResolvedValue(ok(null));
  h.updateUser.mockResolvedValue({ error: null });
  h.verifyOtp.mockResolvedValue({ error: null });
});

describe('fetchNotificationPrefs', () => {
  it('fills keys the stored prefs do not mention from the defaults', async () => {
    const someKey = Object.keys(api.DEFAULT_NOTIFICATION_PREFS)[0]!;
    const flipped = !(api.DEFAULT_NOTIFICATION_PREFS as unknown as Record<string, unknown>)[
      someKey
    ];
    h.result = ok({ notification_prefs: { [someKey]: flipped } });

    const prefs = await api.fetchNotificationPrefs('p1');

    expect(prefs).toEqual({ ...api.DEFAULT_NOTIFICATION_PREFS, [someKey]: flipped });
    const { table, ops } = onlyChain();
    expect(table).toBe('waves_my_profile');
    expect(op(ops, 'eq')).toEqual(['id', 'p1']);
    expect(opNames(ops)).toContain('single');
  });

  it('is exactly the defaults when the column is empty', async () => {
    h.result = ok({ notification_prefs: null });
    expect(await api.fetchNotificationPrefs('p1')).toEqual(api.DEFAULT_NOTIFICATION_PREFS);
  });

  it('throws on an error', async () => {
    h.result = fail('boom');
    await expect(api.fetchNotificationPrefs('p1')).rejects.toThrow('boom');
  });
});

describe('saveNotificationPrefs', () => {
  it('writes the whole prefs object onto my profile', async () => {
    await api.saveNotificationPrefs('p1', api.DEFAULT_NOTIFICATION_PREFS);

    const { table, ops } = onlyChain();
    expect(table).toBe('profiles');
    expect(op(ops, 'update')).toEqual([{ notification_prefs: api.DEFAULT_NOTIFICATION_PREFS }]);
    expect(op(ops, 'eq')).toEqual(['id', 'p1']);
  });

  it('throws on an error', async () => {
    h.result = fail('nope');
    await expect(api.saveNotificationPrefs('p1', api.DEFAULT_NOTIFICATION_PREFS)).rejects.toThrow(
      'nope',
    );
  });
});

describe('discovery settings', () => {
  it('maps the columns to the settings shape', async () => {
    h.result = ok({
      discoverable_by_phone: false,
      discoverable_by_email: true,
      contact_visibility: 'nobody',
    });

    expect(await api.fetchDiscoverySettings('p1')).toEqual({
      discoverableByPhone: false,
      discoverableByEmail: true,
      contactVisibility: 'nobody',
    });
    expect(op(onlyChain().ops, 'select')).toEqual([
      'discoverable_by_phone, discoverable_by_email, contact_visibility',
    ]);
  });

  it('falls back to the defaults for missing columns', async () => {
    h.result = ok({});
    expect(await api.fetchDiscoverySettings('p1')).toEqual(api.DEFAULT_DISCOVERY);
  });

  it('reads an unknown visibility value as "groups", the only other allowed value', async () => {
    h.result = ok({ contact_visibility: 'everyone' });
    expect((await api.fetchDiscoverySettings('p1')).contactVisibility).toBe('groups');
  });

  it('throws when the read fails', async () => {
    h.result = fail('rls');
    await expect(api.fetchDiscoverySettings('p1')).rejects.toThrow('rls');
  });

  it('saves every field back to its column', async () => {
    await api.saveDiscoverySettings('p1', {
      discoverableByPhone: true,
      discoverableByEmail: false,
      contactVisibility: 'nobody',
    });

    const { table, ops } = onlyChain();
    expect(table).toBe('profiles');
    expect(op(ops, 'update')).toEqual([
      {
        discoverable_by_phone: true,
        discoverable_by_email: false,
        contact_visibility: 'nobody',
      },
    ]);
    expect(op(ops, 'eq')).toEqual(['id', 'p1']);
  });

  it('throws when the save fails', async () => {
    h.result = fail('rls');
    await expect(api.saveDiscoverySettings('p1', api.DEFAULT_DISCOVERY)).rejects.toThrow('rls');
  });
});

describe('fetchAppNotices', () => {
  it('reads the newest twenty notices raw, with no time filter', async () => {
    h.result = ok([{ id: 'n1', body: 'x' }]);

    expect(await api.fetchAppNotices()).toEqual([{ id: 'n1', body: 'x' }]);
    const { table, ops } = onlyChain();
    expect(table).toBe('app_notices');
    expect(op(ops, 'order')).toEqual(['visible_from', { ascending: false }]);
    expect(op(ops, 'limit')).toEqual([20]);
    expect(opNames(ops)).not.toContain('gte');
    expect(opNames(ops)).not.toContain('lte');
  });

  it('is empty when the table returns nothing', async () => {
    h.result = ok(null);
    expect(await api.fetchAppNotices()).toEqual([]);
  });

  it('throws on an error', async () => {
    h.result = fail('down');
    await expect(api.fetchAppNotices()).rejects.toThrow('down');
  });
});

describe('disabledCountries', () => {
  it('lists the codes switched off', async () => {
    h.result = ok([{ code: 'KP' }, { code: 'IR' }]);

    expect(await api.disabledCountries()).toEqual(['KP', 'IR']);
    const { table, ops } = onlyChain();
    expect(table).toBe('country_settings');
    expect(op(ops, 'eq')).toEqual(['enabled', false]);
  });

  it('is empty, never a throw, when the read fails — nobody is locked out', async () => {
    h.result = fail('relation does not exist');
    expect(await api.disabledCountries()).toEqual([]);
  });

  it('is empty when there are no rows', async () => {
    h.result = ok(null);
    expect(await api.disabledCountries()).toEqual([]);
  });
});

// ─────────────────────────────────────────────── table writes ──

describe('plain table updates', () => {
  it('updateGroup patches the group row by id', async () => {
    await api.updateGroup('g1', { name: 'Goa', simplify_debts: false });

    const { table, ops } = onlyChain();
    expect(table).toBe('groups');
    expect(op(ops, 'update')).toEqual([{ name: 'Goa', simplify_debts: false }]);
    expect(op(ops, 'eq')).toEqual(['id', 'g1']);
  });

  it('updateMember patches the member row by id', async () => {
    await api.updateMember('m1', { vpa: 'me@upi' });

    const { table, ops } = onlyChain();
    expect(table).toBe('group_members');
    expect(op(ops, 'update')).toEqual([{ vpa: 'me@upi' }]);
    expect(op(ops, 'eq')).toEqual(['id', 'm1']);
  });

  it('leaveGroup stamps left_at rather than deleting the membership', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-09-01T10:00:00.000Z'));
    try {
      await api.leaveGroup('m1');
    } finally {
      vi.useRealTimers();
    }

    const { table, ops } = onlyChain();
    expect(table).toBe('group_members');
    expect(opNames(ops)).not.toContain('delete');
    expect(op(ops, 'update')).toEqual([{ left_at: '2026-09-01T10:00:00.000Z' }]);
    expect(op(ops, 'eq')).toEqual(['id', 'm1']);
  });

  it.each([
    ['updateGroup', () => api.updateGroup('g1', { name: 'x' })],
    ['updateMember', () => api.updateMember('m1', { ghost_name: 'x' })],
    ['leaveGroup', () => api.leaveGroup('m1')],
  ])('%s throws the server message on an error', async (_name, call) => {
    h.result = fail('not allowed');
    await expect(call()).rejects.toThrow('not allowed');
  });
});

const rpcCases: [string, () => Promise<unknown>, string, unknown, unknown, unknown][] = [
  [
    'canUploadGroupPhoto',
    () => api.canUploadGroupPhoto(null),
    'waves_can_upload_group_photo',
    { p_group_id: null },
    true,
    true,
  ],
  [
    'setMemberRole',
    () => api.setMemberRole('m1', 'admin'),
    'waves_set_member_role',
    { p_member_id: 'm1', p_role: 'admin' },
    null,
    undefined,
  ],
  [
    'fetchMemberClaims',
    () => api.fetchMemberClaims('g1'),
    'waves_group_member_claims',
    { p_group_id: 'g1' },
    [{ id: 'c1' }],
    [{ id: 'c1' }],
  ],
  [
    'decideMemberClaim',
    () => api.decideMemberClaim('c1', true),
    'waves_decide_member_claim',
    { p_claim_id: 'c1', p_approve: true },
    { ok: true, status: 'approved' },
    { ok: true, status: 'approved' },
  ],
  [
    'ensureGroupJoinToken',
    () => api.ensureGroupJoinToken('g1'),
    'waves_ensure_group_join_token',
    { p_group_id: 'g1' },
    'tok',
    'tok',
  ],
  [
    'findPerson',
    () => api.findPerson('email', 'a@b.co'),
    'waves_find_person',
    { p_channel: 'email', p_value: 'a@b.co' },
    [{ profile_id: 'p2' }],
    { profile_id: 'p2' },
  ],
  [
    'requestMemberLink',
    () => api.requestMemberLink('ghost-1', 'p9'),
    'waves_request_member_link',
    { p_member_id: 'ghost-1', p_target_profile_id: 'p9' },
    { ok: true, status: 'pending', request_id: 'r1' },
    { ok: true, status: 'pending', request_id: 'r1' },
  ],
  [
    'decideMemberLink',
    () => api.decideMemberLink('r1', false),
    'waves_decide_member_link',
    { p_request_id: 'r1', p_accept: false },
    { ok: true, status: 'declined' },
    { ok: true, status: 'declined' },
  ],
  [
    'cancelMemberLink',
    () => api.cancelMemberLink('r1'),
    'waves_cancel_member_link',
    { p_request_id: 'r1' },
    { ok: true, status: 'cancelled' },
    { ok: true, status: 'cancelled' },
  ],
  [
    'fetchGroupMemberLinks',
    () => api.fetchGroupMemberLinks('g1'),
    'waves_group_member_links',
    { p_group_id: 'g1' },
    [{ id: 'r1', member_id: 'ghost-1' }],
    [{ id: 'r1', member_id: 'ghost-1' }],
  ],
  [
    'fetchMyMemberLinks',
    () => api.fetchMyMemberLinks(),
    'waves_my_member_links',
    undefined,
    [{ id: 'r1', group_id: 'g1' }],
    [{ id: 'r1', group_id: 'g1' }],
  ],
  [
    'fetchMemberLinkCandidates',
    () => api.fetchMemberLinkCandidates('g1'),
    'waves_member_link_candidates',
    { p_group_id: 'g1' },
    [{ profile_id: 'p9', display_name: 'Arun' }],
    [{ profile_id: 'p9', display_name: 'Arun' }],
  ],
  [
    'redeemPromoCode',
    () => api.redeemPromoCode('WAVES'),
    'waves_redeem_promo',
    { p_code: 'WAVES' },
    { ok: false, reason: 'EXPIRED' },
    { ok: false, reason: 'EXPIRED' },
  ],
  [
    'submitFeedback',
    () =>
      api.submitFeedback({
        message: 'Love it',
        kind: 'idea',
        rating: 5,
        appVersion: '1.2.3',
        platform: 'android',
        topics: ['sync'],
      }),
    'waves_submit_feedback',
    {
      p_message: 'Love it',
      p_kind: 'idea',
      p_rating: 5,
      p_app_version: '1.2.3',
      p_platform: 'android',
      p_topics: ['sync'],
    },
    null,
    undefined,
  ],
  [
    'registerDevice',
    () =>
      api.registerDevice({
        deviceId: 'd1',
        label: 'Pixel',
        platform: 'android',
        appVersion: '1.0.0',
      } as never),
    'waves_register_device',
    { p_device_id: 'd1', p_label: 'Pixel', p_platform: 'android', p_app_version: '1.0.0' },
    { overLimit: false },
    { overLimit: false },
  ],
  [
    'fetchDevices',
    () => api.fetchDevices(),
    'waves_list_devices',
    undefined,
    [{ id: 'd1' }],
    [{ id: 'd1' }],
  ],
  [
    'signOutOtherDevices',
    () => api.signOutOtherDevices('d1'),
    'waves_sign_out_other_devices',
    { p_device_id: 'd1', p_erase: false },
    2,
    2,
  ],
];

describe.each(rpcCases)('%s', (_label, call, rpcName, params, data, expected) => {
  it(`calls ${rpcName} with its parameters and returns the answer`, async () => {
    h.rpc.mockResolvedValue(ok(data));

    await expect(call()).resolves.toEqual(expected);

    expect(h.rpc).toHaveBeenCalledTimes(1);
    const [name, sent] = h.rpc.mock.calls[0]!;
    expect(name).toBe(rpcName);
    expect(sent).toEqual(params);
  });

  it('throws the server message on an error', async () => {
    h.rpc.mockResolvedValue(fail(`${rpcName} refused`));
    await expect(call()).rejects.toThrow(`${rpcName} refused`);
  });
});

describe('myStorageUsage', () => {
  it('reads the first row as numbers', async () => {
    h.rpc.mockResolvedValue(ok([{ used_bytes: '1024', cap_bytes: 5_000_000 }]));

    expect(await api.myStorageUsage()).toEqual({ usedBytes: 1024, capBytes: 5_000_000 });
    expect(h.rpc).toHaveBeenCalledWith('waves_my_storage_usage');
  });

  it('is zero on both counts when the RPC returns no row', async () => {
    h.rpc.mockResolvedValue(ok([]));
    expect(await api.myStorageUsage()).toEqual({ usedBytes: 0, capBytes: 0 });
  });

  it('throws on an error', async () => {
    h.rpc.mockResolvedValue(fail('nope'));
    await expect(api.myStorageUsage()).rejects.toThrow('nope');
  });
});

describe('createGroup', () => {
  it('sends every field, trimming the name', async () => {
    h.rpc.mockResolvedValue(ok('g-new'));

    const id = await api.createGroup({
      name: '  Goa trip ',
      type: 'trip' as never,
      currency: 'INR',
      emoji: '🌴',
      simplify: false,
      groupId: 'g-new',
      photoPath: 'g-new/cover.jpg',
      country: 'IN',
      creatorMemberId: 'm-me',
    });

    expect(id).toBe('g-new');
    expect(h.rpc).toHaveBeenCalledWith('waves_create_group', {
      p_name: 'Goa trip',
      p_type: 'trip',
      p_currency: 'INR',
      p_emoji: '🌴',
      p_simplify: false,
      p_group_id: 'g-new',
      p_photo_path: 'g-new/cover.jpg',
      p_country: 'IN',
      p_creator_member_id: 'm-me',
    });
  });

  it('sends nulls for what was left out, a blank name included, and simplifies by default', async () => {
    h.rpc.mockResolvedValue(ok('g2'));

    await api.createGroup({ name: '   ', type: 'home' as never, currency: 'EUR' });

    expect(h.rpc.mock.calls[0]![1]).toEqual({
      p_name: null,
      p_type: 'home',
      p_currency: 'EUR',
      p_emoji: null,
      p_simplify: true,
      p_group_id: null,
      p_photo_path: null,
      p_country: null,
      p_creator_member_id: null,
    });
  });

  it('throws on an error', async () => {
    h.rpc.mockResolvedValue(fail('RATE_LIMITED'));
    await expect(api.createGroup({ type: 'trip' as never, currency: 'INR' })).rejects.toThrow(
      'RATE_LIMITED',
    );
  });
});

describe('deleteGroup', () => {
  it('calls the tombstone RPC', async () => {
    await api.deleteGroup('g1');
    expect(h.rpc).toHaveBeenCalledWith('waves_delete_group', { p_group_id: 'g1' });
  });

  it('turns NOT_ADMIN into a sentence and carries the code on the error', async () => {
    h.rpc.mockResolvedValue(fail('NOT_ADMIN: only admins'));

    const caught = await api.deleteGroup('g1').catch((e: unknown) => e);

    expect(caught).toBeInstanceOf(Error);
    expect((caught as Error).message).toBe(en.group.deleteAdminOnly);
    expect((caught as { code?: string }).code).toBe('NOT_ADMIN');
  });

  it('keeps any other message raw and carries no code', async () => {
    h.rpc.mockResolvedValue(fail('connection reset'));

    const caught = (await api.deleteGroup('g1').catch((e: unknown) => e)) as Error & {
      code?: string;
    };

    expect(caught.message).toBe('connection reset');
    expect(caught.code).toBeUndefined();
  });
});

// ───────────────────────────────────────────── edge functions ──

/** A non-2xx from an edge function, as supabase-js wraps it. */
const functionError = (body: unknown) => ({
  message: 'Edge Function returned a non-2xx status code',
  context: { headers: new Headers(), json: async () => body },
});

describe('edge-function wrappers', () => {
  it('previewInvite asks invite-accept in preview mode', async () => {
    const preview = { group: null, memberCount: 3, claimable: [] };
    h.invoke.mockResolvedValue(ok(preview));

    expect(await api.previewInvite('tok')).toEqual(preview);
    expect(h.invoke).toHaveBeenCalledWith(SERVER_FUNCTIONS.inviteAccept, {
      body: { token: 'tok', mode: 'preview' },
    });
  });

  it('previewInvite fills memberCount and claimable for a company (the server sends the group only)', async () => {
    h.invoke.mockResolvedValue(ok({ group: { id: 'c1', name: 'Co', type: 'company' } }));

    const got = await api.previewInvite('tok');
    expect(got.claimable).toEqual([]);
    expect(got.memberCount).toBe(0);
  });

  it('acceptInvite asks invite-accept in join mode with the claim', async () => {
    const accepted = { group: { id: 'g1', name: 'Goa' }, memberId: 'm1' };
    h.invoke.mockResolvedValue(ok(accepted));

    expect(await api.acceptInvite({ token: 'tok', claimMemberId: 'm-ghost' })).toEqual(accepted);
    expect(h.invoke).toHaveBeenCalledWith(SERVER_FUNCTIONS.inviteAccept, {
      body: { token: 'tok', claimMemberId: 'm-ghost', mode: 'join' },
    });
  });

  it('exportData passes the request through to export-data', async () => {
    const file = { filename: 'g.csv', contentType: 'text/csv', content: 'a,b' };
    h.invoke.mockResolvedValue(ok(file));

    expect(await api.exportData({ groupId: 'g1', format: 'csv', csvSeparator: ';' })).toEqual(file);
    expect(h.invoke).toHaveBeenCalledWith(SERVER_FUNCTIONS.exportData, {
      body: { groupId: 'g1', format: 'csv', csvSeparator: ';' },
    });
  });

  it('fetchFxRate URL-encodes the pair and uses GET', async () => {
    const rate = { from: 'EUR', to: 'INR' };
    h.invoke.mockResolvedValue(ok(rate));

    expect(await api.fetchFxRate('EUR', 'I&R')).toEqual(rate);
    expect(h.invoke).toHaveBeenCalledWith('fx-rate?from=EUR&to=I%26R&stale=1', { method: 'GET' });
  });

  it('fetchFxRate throws a stale reply instead of returning it, with the record stripped', async () => {
    h.invoke.mockResolvedValue(
      ok({
        num: '33647',
        den: '10000000',
        from: 'VND',
        to: 'INR',
        ts: '2026-10-05T00:00:00.000Z',
        source: 'currency-api',
        stale: true,
        day: '2026-10-05',
      }),
    );
    const caught = await api.fetchFxRate('VND', 'INR').catch((error: unknown) => error);
    expect(caught).toBeInstanceOf(StaleFxRateError);
    expect((caught as InstanceType<typeof StaleFxRateError>).day).toBe('2026-10-05');
    expect((caught as InstanceType<typeof StaleFxRateError>).record).toEqual({
      num: '33647',
      den: '10000000',
      from: 'VND',
      to: 'INR',
      ts: '2026-10-05T00:00:00.000Z',
      source: 'currency-api',
    });
  });

  it('fetchFxRate refuses a stale reply with no usable day: an error, never "Rate from "', async () => {
    h.invoke.mockResolvedValue(
      ok({
        num: '33647',
        den: '10000000',
        from: 'VND',
        to: 'INR',
        ts: '2026-10-05T00:00:00.000Z',
        source: 'currency-api',
        stale: true,
      }),
    );
    const caught = await api.fetchFxRate('VND', 'INR').catch((error: unknown) => error);
    expect(caught).toBeInstanceOf(Error);
    expect(caught).not.toBeInstanceOf(StaleFxRateError);
  });

  it('deleteMyAccount sends the reason and reads a missing answer as {}', async () => {
    h.invoke.mockResolvedValueOnce(ok({ memberships_anonymised: 4 }));
    expect(await api.deleteMyAccount('moving on')).toEqual({ memberships_anonymised: 4 });
    expect(h.invoke).toHaveBeenCalledWith('account-delete', { body: { reason: 'moving on' } });

    h.invoke.mockResolvedValueOnce(ok(null));
    expect(await api.deleteMyAccount(null)).toEqual({});
  });

  it('a refusal body with a message but no code surfaces the bare message', async () => {
    h.invoke.mockResolvedValue({ data: null, error: functionError({ message: 'Just this' }) });
    await expect(api.previewInvite('tok')).rejects.toThrow(/^Just this$/);
  });

  it('a refusal body with no message falls back to the transport message', async () => {
    // supabase-js hands back a FunctionsHttpError — an Error carrying the response.
    const error = Object.assign(
      new Error('Edge Function returned a non-2xx status code'),
      functionError({ code: 'X' }),
    );
    h.invoke.mockResolvedValue({ data: null, error });
    await expect(api.previewInvite('tok')).rejects.toThrow(
      'Edge Function returned a non-2xx status code',
    );
  });

  it('an error that is not an Error and has no body is stringified', async () => {
    h.invoke.mockResolvedValue({ data: null, error: 'offline' });
    await expect(api.previewInvite('tok')).rejects.toThrow('offline');
  });
});

// ─────────────────────────────────────── storage-backed uploads ──

describe('group photos', () => {
  // Each upload is versioned by time: pin it, so the path is predictable (1000 → "rs").
  beforeEach(() => {
    vi.spyOn(Date, 'now').mockReturnValue(1000);
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('uploads to <group>/cover-<version>.<ext> and links the path onto the group', async () => {
    const path = await api.uploadGroupPhoto({
      groupId: 'g1',
      base64: 'AAA',
      mimeType: 'image/png',
    });

    expect(path).toBe('g1/cover-rs.png');
    expect(h.putImage).toHaveBeenCalledWith({
      bucket: 'group-photos',
      path: 'g1/cover-rs.png',
      base64: 'AAA',
      contentType: 'image/png',
      groupId: 'g1',
    });
    const { table, ops } = onlyChain();
    expect(table).toBe('groups');
    expect(op(ops, 'update')).toEqual([{ photo_path: 'g1/cover-rs.png' }]);
    expect(op(ops, 'eq')).toEqual(['id', 'g1']);
  });

  it.each([
    ['image/webp', 'webp', 'image/webp'],
    ['image/heic', 'jpg', 'image/jpeg'],
    [null, 'jpg', 'image/jpeg'],
    [undefined, 'jpg', 'image/jpeg'],
  ])('stores a %s upload as .%s (%s)', async (mimeType, ext, contentType) => {
    const path = await api.uploadGroupPhoto({ groupId: 'g1', base64: 'A', mimeType });
    expect(path).toBe(`g1/cover-rs.${ext}`);
    expect(h.putImage.mock.calls[0]![0]).toMatchObject({ contentType });
  });

  it('throws when linking the path fails', async () => {
    h.result = fail('rls');
    await expect(api.uploadGroupPhoto({ groupId: 'g1', base64: 'A' })).rejects.toThrow('rls');
  });

  it('resolves a signed URL from the private bucket', async () => {
    h.imageUrl.mockResolvedValue('https://signed');
    expect(await api.groupPhotoUrl('g1/cover.jpg')).toBe('https://signed');
    expect(h.imageUrl).toHaveBeenCalledWith('group-photos', 'g1/cover.jpg');
  });

  it('removes the object and clears the column', async () => {
    await api.removeGroupPhoto('g1', 'g1/cover.jpg');

    expect(h.removeImage).toHaveBeenCalledWith('group-photos', 'g1/cover.jpg');
    const { table, ops } = onlyChain();
    expect(table).toBe('groups');
    expect(op(ops, 'update')).toEqual([{ photo_path: null }]);
  });

  it('throws when clearing the column fails', async () => {
    h.result = fail('rls');
    await expect(api.removeGroupPhoto('g1', null)).rejects.toThrow('rls');
  });
});

describe('avatars', () => {
  // Each upload is versioned by time: pin it, so the path is predictable (1000 → "rs").
  beforeEach(() => {
    vi.spyOn(Date, 'now').mockReturnValue(1000);
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('uploads to <profile>/avatar-<version>.<ext> and stores the path on the profile', async () => {
    const path = await api.uploadAvatar({ profileId: 'p1', base64: 'D' });

    expect(path).toBe('p1/avatar-rs.jpg');
    expect(h.putImage).toHaveBeenCalledWith({
      bucket: 'avatars',
      path: 'p1/avatar-rs.jpg',
      base64: 'D',
      contentType: 'image/jpeg',
    });
    const { table, ops } = onlyChain();
    expect(table).toBe('profiles');
    expect(op(ops, 'update')).toEqual([{ avatar_url: 'p1/avatar-rs.jpg' }]);
    expect(op(ops, 'eq')).toEqual(['id', 'p1']);
  });

  it('drops the replaced avatar object, but never a provider URL', async () => {
    h.removeImage.mockResolvedValue(undefined);
    await api.uploadAvatar({ profileId: 'p1', base64: 'D', previous: 'p1/avatar-old.jpg' });
    expect(h.removeImage).toHaveBeenCalledWith('avatars', 'p1/avatar-old.jpg');
    h.removeImage.mockClear();
    await api.uploadAvatar({ profileId: 'p1', base64: 'D', previous: 'https://lh3/x.jpg' });
    expect(h.removeImage).not.toHaveBeenCalled();
  });

  it('throws when linking the avatar fails', async () => {
    h.result = fail('rls');
    await expect(api.uploadAvatar({ profileId: 'p1', base64: 'D' })).rejects.toThrow('rls');
  });

  it('shows a provider URL as-is, signs a storage path, and has nothing for nothing', async () => {
    h.imageUrl.mockResolvedValue('https://signed');

    expect(await api.avatarPhotoUrl('https://lh3.googleusercontent.com/a')).toBe(
      'https://lh3.googleusercontent.com/a',
    );
    expect(await api.avatarPhotoUrl(null)).toBeNull();
    expect(h.imageUrl).not.toHaveBeenCalled();

    expect(await api.avatarPhotoUrl('p1/avatar.jpg')).toBe('https://signed');
    expect(h.imageUrl).toHaveBeenCalledWith('avatars', 'p1/avatar.jpg');
  });

  it('deletes only our own object, and always clears the column', async () => {
    await api.removeAvatar('p1', 'https://lh3.googleusercontent.com/a');
    expect(h.removeImage).not.toHaveBeenCalled();

    await api.removeAvatar('p1', 'p1/avatar.png');
    expect(h.removeImage).toHaveBeenCalledWith('avatars', 'p1/avatar.png');

    expect(h.chains).toHaveLength(2);
    for (const chain of h.chains) {
      expect(chain.table).toBe('profiles');
      expect(op(chain.ops, 'update')).toEqual([{ avatar_url: '' }]);
    }
  });

  it('throws when clearing the column fails', async () => {
    h.result = fail('rls');
    await expect(api.removeAvatar('p1', null)).rejects.toThrow('rls');
  });
});

// ─────────────────────────────────────── adding a contact ──

describe('startAddingContact', () => {
  it('asks the auth service to attach a normalised email', async () => {
    await api.startAddingContact(api.ContactChannel.Email, '  Ravi@Example.COM ');
    expect(h.updateUser).toHaveBeenCalledWith({ email: 'ravi@example.com' });
    expect(h.sendPhoneCode).not.toHaveBeenCalled();
  });

  it('proves a phone through the phone-code path, never the auth service', async () => {
    await api.startAddingContact(api.ContactChannel.Phone, '+91 98765 43210');
    expect(h.sendPhoneCode).toHaveBeenCalledWith('+919876543210');
    expect(h.updateUser).not.toHaveBeenCalled();
  });

  it('refuses a number without a country code before sending anything', async () => {
    await expect(api.startAddingContact(api.ContactChannel.Phone, '9876543210')).rejects.toThrow(
      /country code/,
    );
    expect(h.sendPhoneCode).not.toHaveBeenCalled();
  });

  it('explains "manual linking is disabled" as configuration, not a mistake', async () => {
    h.updateUser.mockResolvedValue({ error: { message: 'Manual linking is disabled' } });
    await expect(api.startAddingContact(api.ContactChannel.Email, 'a@b.co')).rejects.toThrow(
      'Linking a contact is switched off for this Waves server. Nothing is lost — carry on as a guest.',
    );
  });

  it('passes any other auth error through', async () => {
    h.updateUser.mockResolvedValue({ error: { message: 'Email rate limit exceeded' } });
    await expect(api.startAddingContact(api.ContactChannel.Email, 'a@b.co')).rejects.toThrow(
      'Email rate limit exceeded',
    );
  });
});

describe('confirmContact', () => {
  it('verifies an email change with the trimmed code', async () => {
    await api.confirmContact(api.ContactChannel.Email, 'A@B.co', ' 123456 ');
    expect(h.verifyOtp).toHaveBeenCalledWith({
      email: 'a@b.co',
      token: '123456',
      type: 'email_change',
    });
  });

  it('attaches a phone through the phone-code path', async () => {
    await api.confirmContact(api.ContactChannel.Phone, '+919876543210', '654321 ');
    expect(h.attachPhoneCode).toHaveBeenCalledWith('+919876543210', '654321');
    expect(h.verifyOtp).not.toHaveBeenCalled();
  });

  it('throws the verification error', async () => {
    h.verifyOtp.mockResolvedValue({ error: { message: 'Token has expired' } });
    await expect(api.confirmContact(api.ContactChannel.Email, 'a@b.co', '1')).rejects.toThrow(
      'Token has expired',
    );
  });
});

describe('re-exports', () => {
  it('exposes the invite link helpers from the one source of the site domain', () => {
    expect(typeof api.INVITE_BASE).toBe('string');
    expect(typeof api.groupJoinLink).toBe('function');
  });
});

describe('lastOwnerCompany', () => {
  const id = '1b2c3d4e-0000-4000-8000-00000000abcd';
  it('reads the company id from the edge refusal, with or without the code prefix', () => {
    expect(api.lastOwnerCompany(new Error(`LAST_OWNER_COMPANY: ${id}`))).toBe(id);
    expect(api.lastOwnerCompany(new Error(`ERASE_FAILED: LAST_OWNER_COMPANY: ${id}`))).toBe(id);
  });
  it('is null for any other failure', () => {
    expect(api.lastOwnerCompany(new Error('ERASE_FAILED: boom'))).toBeNull();
    expect(api.lastOwnerCompany(null)).toBeNull();
  });
});
