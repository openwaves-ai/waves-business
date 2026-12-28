import { describe, expect, it } from 'vitest';

import { ownExpenseDrafts } from '@/lib/voiceOwnExpense';

const ids = () => {
  let n = 0;
  return () => `id-${(n += 1)}`;
};

describe('ownExpenseDrafts', () => {
  it('reads one expense in the business currency', () => {
    const read = ownExpenseDrafts('spent 450 on petrol', 'INR', ids());
    expect(read.status).toBe('ready');
    if (read.status !== 'ready') return;
    expect(read.drafts).toHaveLength(1);
    expect(read.drafts[0]).toMatchObject({ id: 'id-1', amount: 45000n });
    expect(read.drafts[0]!.note.toLowerCase()).toContain('petrol');
  });

  it('keeps two expenses said in one breath apart', () => {
    const read = ownExpenseDrafts('200 for tea and 300 for lunch', 'INR', ids());
    expect(read.status === 'ready' && read.drafts.map((draft) => draft.amount)).toEqual([
      20000n,
      30000n,
    ]);
  });

  it('refuses a currency that is not the business currency', () => {
    expect(ownExpenseDrafts('spent 20 dollars on lunch', 'INR', ids()).status).toBe('currency');
  });

  it('is nothing without an amount', () => {
    expect(ownExpenseDrafts('hello there', 'INR', ids()).status).toBe('none');
  });
});
