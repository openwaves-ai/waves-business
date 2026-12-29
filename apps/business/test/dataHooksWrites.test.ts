/**
 * The write side of `src/data/hooks.ts`: what each action puts on the queue, or
 * sends to the server.
 *
 * Most writes queue rather than call (ADR-005): the envelope is what reaches
 * the server, possibly hours later, so its kind, scope and payload are the
 * contract being tested — a bigint that is not turned into a decimal string, or
 * a pin written to the group's scope instead of the person's, is a write that
 * syncs wrong. The few that still go straight to an RPC (attachments, comments,
 * proofs, member admin) are checked for the call they make, the cleanup they do
 * when it fails, and the flush or invalidation that follows.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';

import { MutationKind, type QueuedMutation } from '@waves/core';

import {
  query,
  render,
  resetHarness,
  resetSync,
  sync,
  syncModule,
  type CapturedMutation,
} from './support/hookHarness';

vi.mock('@/lib/events', () => ({ track: vi.fn(), trackFeature: vi.fn() }));
vi.mock('react', async () => {
  const harness = await import('./support/hookHarness');
  return { ...harness.fakeReact, default: harness.fakeReact };
});
vi.mock(
  '@tanstack/react-query',
  async () => (await import('./support/hookHarness')).fakeReactQuery,
);
vi.mock('@/sync', async () => (await import('./support/hookHarness')).fakeSync);
// `@/lib/phone` reads the device region from here; the real module pulls React Native.
vi.mock('@/i18n', () => ({ deviceCountry: () => null }));

const uuid = vi.hoisted(() => ({ n: 0 }));
vi.mock('@/lib/companiesEnabled', async () => ({
  COMPANIES_ENABLED: true,
  ...(await import('../src/lib/companiesGate')),
}));
vi.mock('expo-crypto', () => ({ randomUUID: () => `uuid-${++uuid.n}` }));

const auth = vi.hoisted(() => ({
  value: { session: null, profile: null } as {
    session: { user: { id: string } } | null;
    profile: { id: string; country_code?: string | null } | null;
  },
}));
vi.mock('@/lib/auth', () => ({ useAuth: () => auth.value }));
vi.mock('@/lib/observability', () => ({ reportHandled: vi.fn() }));

const backend = vi.hoisted(() => ({
  rpc: vi.fn(),
  channel: vi.fn(),
  removeChannel: vi.fn(),
}));
vi.mock('@/lib/backend', () => ({ backend }));

const api = vi.hoisted(() => ({
  createGroup: vi.fn(),
  deleteGroup: vi.fn(() => Promise.resolve()),
  fetchBalances: vi.fn(),
  fetchExpenseVersions: vi.fn(),
  fetchItemClaims: vi.fn(),
  fetchOpenReceipts: vi.fn(),
  fetchReceipt: vi.fn(),
  fetchMemberClaims: vi.fn(),
  decideMemberClaim: vi.fn(() => Promise.resolve({ ok: true })),
  mergeMemberInto: vi.fn(() => Promise.resolve({ ok: true, member_id: 'm-2' })),
  requestMemberLink: vi.fn(() => Promise.resolve({ ok: true, status: 'pending' })),
  decideMemberLink: vi.fn(() => Promise.resolve({ ok: true, status: 'accepted' })),
  cancelMemberLink: vi.fn(() => Promise.resolve({ ok: true, status: 'cancelled' })),
  recordSettlement: vi.fn(),
  leaveGroup: vi.fn(() => Promise.resolve()),
  updateGroup: vi.fn(),
  updateMember: vi.fn(() => Promise.resolve()),
  setMemberRole: vi.fn(() => Promise.resolve()),
  removeExpenseReceipt: vi.fn(() => Promise.resolve()),
}));
vi.mock('@/data/api', () => api);

const storage = vi.hoisted(() => ({
  putImage: vi.fn((_input: Record<string, unknown>) => Promise.resolve()),
  removeRestrictedImage: vi.fn((_bucket: string, _subject: string, _path: string) =>
    Promise.resolve(),
  ),
}));
vi.mock('@/lib/storage', () => storage);

const image = vi.hoisted(() => ({ pickAlbumPhoto: vi.fn() }));
vi.mock('@/lib/image', () => image);

const hooks = await import('@/data/hooks');

const OWNER = 'user-me';

/** The single mutate call made, as [kind, scope, payload, clientMutationId?]. */
function onlyMutate(): unknown[] {
  expect(sync.mutate).toHaveBeenCalledTimes(1);
  return sync.mutate.mock.calls[0]!;
}

function mutation<I, O = unknown>(hook: () => unknown): CapturedMutation<I, O> {
  return render(hook) as CapturedMutation<I, O>;
}

/** Let `invalidateGroup`'s flush → invalidate chain run. */
async function settled(): Promise<void> {
  await vi.waitFor(() => expect(query.client.invalidateQueries).toHaveBeenCalled());
}

beforeEach(() => {
  resetHarness();
  resetSync();
  uuid.n = 0;
  auth.value = { session: { user: { id: OWNER } }, profile: { id: 'p-me', country_code: 'IN' } };
  backend.rpc.mockReset();
  backend.rpc.mockResolvedValue({ data: null, error: null });
  storage.putImage.mockClear();
  storage.removeRestrictedImage.mockReset();
  storage.removeRestrictedImage.mockImplementation(() => Promise.resolve());
  image.pickAlbumPhoto.mockReset();
  for (const fn of Object.values(api)) fn.mockClear();
});

describe('groups', () => {
  it('useCreateGroup queues the group under an id chosen here, naming the creator', async () => {
    const create = mutation<Record<string, unknown>, string>(() => hooks.useCreateGroup());
    const id = await create.mutationFn({ name: '  Goa  ', type: 'trip', currency: 'INR' });
    expect(id).toBe('uuid-1');
    expect(onlyMutate()).toEqual([
      MutationKind.GroupCreate,
      'uuid-1',
      {
        name: 'Goa',
        type: 'trip',
        currency: 'INR',
        emoji: null,
        simplify: true,
        photoPath: null,
        country: null,
        creatorMemberId: 'uuid-2',
        creatorProfileId: 'p-me',
        creatorName: null,
      },
    ]);
  });

  it("useCreateGroup gives a business the phone's time zone, right behind the create", async () => {
    const create = mutation<Record<string, unknown>, string>(() => hooks.useCreateGroup());
    const id = await create.mutationFn({ name: 'Acme', type: 'company', currency: 'USD' });
    expect(sync.mutate.mock.calls.map((c) => c.slice(0, 2))).toEqual([
      [MutationKind.GroupCreate, id],
      [MutationKind.GroupUpdate, id],
    ]);
    expect(sync.mutate.mock.calls[1]?.[2]).toEqual({
      time_zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    });
  });

  it('useCreateGroup keeps ids the caller already chose, and a blank name is no name', async () => {
    auth.value = { session: null, profile: null };
    const create = mutation<Record<string, unknown>, string>(() => hooks.useCreateGroup());
    const id = await create.mutationFn({
      groupId: 'g-mine',
      creatorMemberId: 'm-mine',
      name: '   ',
      type: 'home',
      currency: 'EUR',
      emoji: '🏠',
      simplify: false,
      photoPath: 'p.jpg',
      country: 'FR',
    });
    expect(id).toBe('g-mine');
    expect(onlyMutate()[2]).toMatchObject({
      name: null,
      emoji: '🏠',
      simplify: false,
      photoPath: 'p.jpg',
      country: 'FR',
      creatorMemberId: 'm-mine',
      creatorProfileId: null,
    });
  });

  it('useUpdateGroup queues the patch as-is', async () => {
    await mutation<Record<string, unknown>>(() => hooks.useUpdateGroup('g-1')).mutationFn({
      name: 'New',
    });
    expect(onlyMutate()).toEqual([MutationKind.GroupUpdate, 'g-1', { name: 'New' }]);
  });

  it('useUpdateGroup carries baseUnits through when the caller sends it (content guard)', async () => {
    // The families screen passes the units map it was editing FROM alongside
    // the new units map, so the server can compare by content and reject a
    // stale concurrent admin edit without being confused by an unrelated rename.
    const baseUnits = { fam1: { name: 'Sharma', members: ['m-1'] } };
    await mutation<Record<string, unknown>>(() => hooks.useUpdateGroup('g-1')).mutationFn({
      units: { fam1: { name: 'Sharma', members: ['m-1', 'm-2'] } },
      baseUnits,
    });
    expect(onlyMutate()).toEqual([
      MutationKind.GroupUpdate,
      'g-1',
      { units: { fam1: { name: 'Sharma', members: ['m-1', 'm-2'] } }, baseUnits },
    ]);
  });

  it('useLeaveGroup forgets the group locally before refreshing', async () => {
    const leave = mutation<string>(() => hooks.useLeaveGroup('g-1'));
    await leave.mutationFn('m-1');
    expect(api.leaveGroup).toHaveBeenCalledWith('m-1');
    await leave.onSuccess?.();
    expect(sync.forgetGroup).toHaveBeenCalledWith('g-1');
    await settled();
    expect(syncModule.engineFlush).toHaveBeenCalledWith({ groupIds: ['g-1'] });
  });

  it('flushes pending group writes and blocks leaving if they did not drain', async () => {
    sync.queue = [{ groupId: 'g-1' } as unknown as QueuedMutation];
    sync.flushGroup.mockResolvedValue(false);
    const leave = mutation<string>(() => hooks.useLeaveGroup('g-1'));
    await expect(leave.mutationFn('m-1')).rejects.toThrow(/unsent changes/i);
    expect(sync.flushGroup).toHaveBeenCalledWith('g-1');
    expect(api.leaveGroup).not.toHaveBeenCalled();
  });

  it('leaves once the pending group writes have drained', async () => {
    sync.queue = [{ groupId: 'g-1' } as unknown as QueuedMutation];
    sync.flushGroup.mockResolvedValue(true);
    const leave = mutation<string>(() => hooks.useLeaveGroup('g-1'));
    await leave.mutationFn('m-1');
    expect(api.leaveGroup).toHaveBeenCalledWith('m-1');
  });

  it.each(['delete', 'leave'] as const)(
    '%s navigates after success but before forgetting the group',
    async (action) => {
      const navigate = vi.fn(() => {
        expect(sync.forgetGroup).not.toHaveBeenCalled();
      });
      const write = mutation<string | undefined>(() =>
        action === 'delete'
          ? hooks.useDeleteGroup('g-1', navigate)
          : hooks.useLeaveGroup('g-1', navigate),
      );
      await write.mutationFn(action === 'delete' ? undefined : 'm-1');
      expect(navigate).not.toHaveBeenCalled();
      expect(action === 'delete' ? api.deleteGroup : api.leaveGroup).toHaveBeenCalledWith(
        action === 'delete' ? 'g-1' : 'm-1',
      );
      await write.onSuccess?.();
      expect(navigate).toHaveBeenCalledTimes(1);
      expect(sync.forgetGroup).toHaveBeenCalledWith('g-1');
      await settled();
    },
  );

  it('deleting a group the server never got drops it on this phone, not on the server', async () => {
    syncModule.isGroupUnsynced.mockResolvedValue(true);
    const navigate = vi.fn(() => {
      expect(syncModule.forgetUnsyncedGroup).not.toHaveBeenCalled();
    });
    const write = mutation<undefined, 'local' | 'server'>(() =>
      hooks.useDeleteGroup('g-1', navigate),
    );
    await expect(write.mutationFn(undefined)).resolves.toBe('local');
    expect(api.deleteGroup).not.toHaveBeenCalled();
    await write.onSuccess?.('local');
    expect(navigate).toHaveBeenCalledTimes(1);
    await settled();
    expect(syncModule.forgetUnsyncedGroup).toHaveBeenCalledWith('g-1');
    expect(api.deleteGroup).not.toHaveBeenCalled();
    expect(sync.forgetGroup).not.toHaveBeenCalled();
  });

  it('deletes on the server after all when the create landed between the check and the drop', async () => {
    syncModule.isGroupUnsynced.mockResolvedValue(true);
    syncModule.forgetUnsyncedGroup.mockResolvedValue(false);
    const write = mutation<undefined, 'local' | 'server'>(() => hooks.useDeleteGroup('g-1'));
    await write.mutationFn(undefined);
    await write.onSuccess?.('local');
    await settled();
    expect(api.deleteGroup).toHaveBeenCalledWith('g-1');
    expect(sync.forgetGroup).toHaveBeenCalledWith('g-1');
  });

  it('a server refusal of the delete reaches the caller instead of passing quietly', async () => {
    api.deleteGroup.mockRejectedValueOnce(new Error('NOT_FOUND: no such group'));
    const write = mutation<undefined, 'local' | 'server'>(() => hooks.useDeleteGroup('g-1'));
    await expect(write.mutationFn(undefined)).rejects.toThrow(/NOT_FOUND/);
    expect(syncModule.forgetUnsyncedGroup).not.toHaveBeenCalled();
  });
});

describe('members', () => {
  it('useAddGhostMember queues a ghost under a client-chosen id', async () => {
    const add = mutation<unknown, string>(() => hooks.useAddGhostMember('g-1'));
    await expect(add.mutationFn('Ravi')).resolves.toBe('uuid-1');
    expect(onlyMutate()).toEqual([
      MutationKind.MemberAddGhost,
      'g-1',
      { memberId: 'uuid-1', name: 'Ravi', email: null, phone: null },
    ]);
  });

  it('useAddGhostMember reads a bare local number in the account country', async () => {
    const add = mutation<unknown, string>(() => hooks.useAddGhostMember('g-1'));
    await add.mutationFn({ name: 'Ravi', email: 'r@example.com', phone: '98765 43210' });
    expect(onlyMutate()[2]).toEqual({
      memberId: 'uuid-1',
      name: 'Ravi',
      email: 'r@example.com',
      phone: '+919876543210',
    });
  });

  it('useAddGhostMember refuses a local number with no region to read it in', async () => {
    auth.value = { session: { user: { id: OWNER } }, profile: { id: 'p-me', country_code: null } };
    const add = mutation<unknown, string>(() => hooks.useAddGhostMember('g-1'));
    await expect(add.mutationFn({ name: 'Ravi', phone: '9876543210' })).rejects.toThrow();
    expect(sync.mutate).not.toHaveBeenCalled();
  });

  it('useUpdateMember and useSetMemberRole call the server, then refresh the group', async () => {
    const update = mutation<{ memberId: string; patch: Record<string, unknown> }>(() =>
      hooks.useUpdateMember('g-1'),
    );
    await update.mutationFn({ memberId: 'm-1', patch: { vpa: 'a@upi' } });
    expect(api.updateMember).toHaveBeenCalledWith('m-1', { vpa: 'a@upi' });
    update.onSuccess?.();
    await settled();

    const role = mutation<{ memberId: string; role: 'admin' | 'member' }>(() =>
      hooks.useSetMemberRole('g-1'),
    );
    await role.mutationFn({ memberId: 'm-2', role: 'admin' });
    expect(api.setMemberRole).toHaveBeenCalledWith('m-2', 'admin');
    role.onSuccess?.();
    expect(syncModule.engineFlush).toHaveBeenCalled();
  });

  it('useRequestMemberLink and useCancelMemberLink refresh the asks the admin is waiting on', async () => {
    const ask = mutation<{ memberId: string; targetProfileId: string }>(() =>
      hooks.useRequestMemberLink('g-1'),
    );
    await ask.mutationFn({ memberId: 'ghost-1', targetProfileId: 'p-9' });
    expect(api.requestMemberLink).toHaveBeenCalledWith('ghost-1', 'p-9');
    await ask.onSuccess?.();
    expect(query.client.invalidateQueries).toHaveBeenCalledWith({
      queryKey: ['group', 'g-1', 'member-links'],
    });

    const cancel = mutation<string>(() => hooks.useCancelMemberLink('g-1'));
    await cancel.mutationFn('r-1');
    expect(api.cancelMemberLink).toHaveBeenCalledWith('r-1');
    await cancel.onSuccess?.();
    expect(query.client.invalidateQueries).toHaveBeenCalledWith({
      queryKey: ['group', 'g-1', 'member-links'],
    });
  });

  it('useDecideMemberLink refreshes my asks, and the group list only when I accepted', async () => {
    const decide = mutation<{ requestId: string; accept: boolean }>(() =>
      hooks.useDecideMemberLink(),
    );
    // The hook reads the variables back in onSuccess, which the harness's
    // captured shape does not model.
    const onSuccess = decide.onSuccess as unknown as (
      verdict: { ok: boolean },
      variables: { requestId: string; accept: boolean },
    ) => Promise<void>;
    await decide.mutationFn({ requestId: 'r-1', accept: false });
    expect(api.decideMemberLink).toHaveBeenCalledWith('r-1', false);
    await onSuccess({ ok: true }, { requestId: 'r-1', accept: false });
    expect(query.client.invalidateQueries).toHaveBeenCalledWith({
      queryKey: ['member-links', 'mine'],
    });
    expect(query.client.invalidateQueries).not.toHaveBeenCalledWith({ queryKey: ['groups'] });

    await onSuccess({ ok: true }, { requestId: 'r-1', accept: true });
    expect(query.client.invalidateQueries).toHaveBeenCalledWith({ queryKey: ['groups'] });
  });

  it('useDecideMemberClaim refreshes the claims and the members together', async () => {
    const decide = mutation<{ claimId: string; approve: boolean }>(() =>
      hooks.useDecideMemberClaim('g-1'),
    );
    await decide.mutationFn({ claimId: 'c-1', approve: true });
    expect(api.decideMemberClaim).toHaveBeenCalledWith('c-1', true);
    await decide.onSuccess?.();
    expect(query.client.invalidateQueries).toHaveBeenCalledWith({
      queryKey: ['group', 'g-1', 'member-claims'],
    });
    await vi.waitFor(() =>
      expect(query.client.invalidateQueries).toHaveBeenCalledWith({ queryKey: ['group', 'g-1'] }),
    );
  });
});

describe('invalidateGroup', () => {
  it('also refreshes expense histories once the flush is done', async () => {
    hooks.invalidateGroup(query.client as never, 'g-1');
    await vi.waitFor(() =>
      expect(query.client.invalidateQueries).toHaveBeenCalledWith({ queryKey: ['expense'] }),
    );
    expect(query.client.invalidateQueries).toHaveBeenCalledWith({ queryKey: ['group', 'g-1'] });
  });
});
