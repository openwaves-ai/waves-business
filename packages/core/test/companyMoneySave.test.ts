import { describe, expect, it } from 'vitest';

import { RequestIds, VendorPaymentDraft, type VendorPaymentPart } from '../src';

const ids = () => {
  let n = 0;
  return () => `id${(n += 1)}`;
};

describe('RequestIds', () => {
  it('keeps the id for the same content, changes it with the content and after a save', () => {
    const r = new RequestIds(ids());
    expect(r.for({ amount: 5n })).toBe('id1');
    expect(r.for({ amount: 5n })).toBe('id1');
    expect(r.for({ amount: 6n })).toBe('id2');
    r.done();
    expect(r.for({ amount: 6n })).toBe('id3');
  });
});

describe('VendorPaymentDraft', () => {
  it('after the payment is saved and the advance fails, only the same advance is sent again', async () => {
    const draft = new VendorPaymentDraft(ids());
    const sent: VendorPaymentPart[] = [];
    let fail = true;
    const post = async (p: VendorPaymentPart) => {
      sent.push(p);
      if (p.kind === 'advance' && fail) throw new Error('offline');
    };
    const input = { balance: 3000n, amount: 3500n, kind: 'payment' as const };
    await expect(draft.send(input, post)).rejects.toThrow('offline');
    expect(draft.partSaved).toBe(true);
    expect(draft.saved.map((p) => p.amountMinor)).toEqual([3000n]);
    expect(draft.left.map((p) => p.amountMinor)).toEqual([500n]);

    // Even if the form were changed, what is left stays what it was.
    fail = false;
    await draft.send({ balance: 0n, amount: 9000n, kind: 'advance' }, post);
    expect(sent).toEqual([
      { entryId: 'id1', kind: 'payment', amountMinor: 3000n },
      { entryId: 'id2', kind: 'advance', amountMinor: 500n },
      { entryId: 'id2', kind: 'advance', amountMinor: 500n },
    ]);
    expect(draft.partSaved).toBe(false);

    // Everything is saved: sending again does nothing.
    await draft.send(input, post);
    expect(sent).toHaveLength(3);
  });

  it('when nothing is saved yet, the same amount keeps its split and a new amount is split again', async () => {
    const draft = new VendorPaymentDraft(ids());
    const sent: bigint[] = [];
    const post = async (p: VendorPaymentPart) => {
      sent.push(p.amountMinor);
      throw new Error('offline');
    };
    await expect(
      draft.send({ balance: 3000n, amount: 3500n, kind: 'payment' }, post),
    ).rejects.toThrow();
    expect(draft.partSaved).toBe(false);
    await expect(
      draft.send({ balance: 0n, amount: 3500n, kind: 'payment' }, post),
    ).rejects.toThrow();
    await expect(
      draft.send({ balance: 3000n, amount: 2000n, kind: 'payment' }, post),
    ).rejects.toThrow();
    expect(sent).toEqual([3000n, 3000n, 2000n]);
  });

  it('a fresh form gets fresh ids', async () => {
    const newId = ids();
    const seen: string[] = [];
    for (let i = 0; i < 2; i += 1)
      await new VendorPaymentDraft(newId).send(
        { balance: 1n, amount: 2n, kind: 'payment' },
        async (p) => void seen.push(p.entryId),
      );
    expect(new Set(seen).size).toBe(4);
  });
});
