import { describe, expect, it } from 'vitest';

import { companyErrorText, enqueue, MutationKind, type QueuedMutation } from '../src';

const set = (id: string, phone: string) =>
  ({
    clientMutationId: id,
    kind: MutationKind.CompanyVendorSet,
    groupId: 'g1',
    clientCreatedAt: '2026-12-29T10:00:00Z',
    payload: { vendorId: 'v1', name: 'Sharma', phone, category: null },
  }) as never;

describe('a vendor the server refused', () => {
  it('is corrected in place, ahead of the bill that needs it', () => {
    let queue: QueuedMutation[] = enqueue([], set('m1', '12'));
    queue = enqueue(queue, {
      clientMutationId: 'm2',
      kind: MutationKind.CompanyVendorEntryCreate,
      groupId: 'g1',
      clientCreatedAt: '2026-12-29T10:01:00Z',
      payload: { entryId: 'e1', vendorId: 'v1' },
    } as never);
    queue = queue.map((m) =>
      m.clientMutationId === 'm1'
        ? { ...m, rejection: { code: 'INVALID_PHONE', message: '' } as never }
        : m,
    );
    const fixed = enqueue(queue, set('m3', '9876543210'));
    expect(fixed.map((m) => m.clientMutationId)).toEqual(['m1', 'm2']);
    expect(fixed[0]).toMatchObject({ rejection: null, payload: { phone: '9876543210' } });
  });

  it('a vendor that was not refused keeps its edits as separate changes', () => {
    const queue = enqueue(enqueue([], set('m1', '1234567')), set('m2', '7654321'));
    expect(queue.at(-1)?.payload).toMatchObject({ phone: '7654321' });
  });

  it.each(['en', 'hi', 'ta', 'ar'])('says what is wrong with the number (%s)', (language) => {
    const said = companyErrorText('INVALID_PHONE: use digits', language);
    expect(said).toBeTruthy();
    expect(said).not.toBe(companyErrorText('INVALID_DATA', language));
  });
});
