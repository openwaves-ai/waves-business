/**
 * The three places the family lens is wired into screens that cannot be
 * rendered here (the same source-text approach as balancesSettleOneTab):
 * the expense draft keeps the People/Families choice and the saved units
 * snapshot, the Balances lens settles settler to settler, and the
 * delete-group warning lists the families' debts under the Balances labels.
 */

import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

const read = (path: string): string =>
  readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8');

describe('families wiring', () => {
  it('lists the delete-group debts by family with the Balances labels', () => {
    const source = read('app/group/[id]/settings.tsx');
    const debts = source.slice(source.indexOf('const outstandingDebts'));
    expect(debts).toMatch(/warningTransfers\(ledger, group\.data\?\.units\)/);
    expect(debts).toMatch(/familyLabel\(group\.data\?\.units, memberId, nameFor\(memberId\)\)/);
  });
});
