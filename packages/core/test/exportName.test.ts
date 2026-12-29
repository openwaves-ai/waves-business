import { describe, expect, it } from 'vitest';
import {
  cashManagers,
  chosenName,
  companyEntryFromRow,
  companyStatement,
  exportPersonName,
  formatCompanyStatement,
  managerBudget,
  poolBalance,
  sameTimeZone,
  statementSideText,
  type VendorLine,
} from '../src';

const words = { company: 'Acme', locale: 'en-IN', someone: 'Someone' };
const person = (display_name: string | null, role = 'member') => ({
  role,
  profile: { display_name },
});

describe('a person in a file that leaves the app', () => {
  it('goes by their name, else the business for an owner, else the role', () => {
    expect(exportPersonName(person('Asha', 'admin'), words)).toBe('Asha');
    expect(exportPersonName(person('Guest', 'admin'), words)).toBe('Acme');
    expect(exportPersonName(person(null, 'admin'), { ...words, company: ' ' })).toBe('Owner');
    expect(exportPersonName(person(null, 'manager'), words)).toBe('Manager');
    expect(exportPersonName({ role: 'member', invite_email: 'ravi@x.in' }, words)).toBe('ravi');
    expect(exportPersonName(person(null), words)).toBe('Someone');
    expect(exportPersonName(undefined, words)).toBe('Someone');
  });

  it('never repeats a stored "You", in any language', () => {
    for (const you of ['You', 'आप', 'நீங்கள்', 'أنت']) {
      expect(chosenName(you)).toBe('');
      expect(exportPersonName(person(you, 'admin'), words)).toBe('Acme');
    }
    expect(chosenName('Youssef')).toBe('Youssef');
  });

  it('is named in the shared statement and in who owes whom', () => {
    const employee = exportPersonName(person('You', 'admin'), words);
    const text = formatCompanyStatement(
      companyStatement([], { memberId: 'm', from: '2026-12-01', to: '2026-12-31' }),
      { company: 'Acme', employee, money: String },
    );
    expect(text).toContain('statement for Acme');
    expect(text).not.toMatch(/\byou\b/i);
    expect(statementSideText('company_owes', 'A$&B', 'en-IN')).toBe('The business owes A$&B');
    for (const locale of ['en-IN', 'hi-IN', 'ta-IN', 'ar-AE', 'fr'])
      for (const side of ['company_owes', 'employee_owes'] as const) {
        const line = statementSideText(side, 'Ravi', locale);
        expect(line).toContain('Ravi');
        expect(line).not.toMatch(/\byou\b|आप|நீங்கள்|உங்கள|أنت/i);
      }
  });
});

describe('the cash of a manager who left', () => {
  it('is what Home calls left of the budget, so given out and left add up', () => {
    const cash = (id: string, member_id: string, entry_kind: string, amount: number) =>
      companyEntryFromRow({
        id,
        group_id: 'g',
        member_id,
        entry_kind,
        amount,
        currency: 'INR',
        occurred_on: '2026-12-01',
        status: 'approved',
        created_at: '2026-12-01T00:00:00Z',
        funding_manager_id: member_id === 'gone' ? null : 'gone',
      } as never);
    const entries = [cash('a', 'gone', 'allocation', 1000), cash('b', 'emp', 'advance', 300)];
    const line = (amount: bigint) =>
      [
        {
          id: 'v',
          vendorId: 'v',
          kind: 'payment',
          amount,
          status: 'approved',
          fundingManagerId: 'gone',
        },
      ] as unknown as VendorLine[];
    const people = [{ id: 'gone', role: 'manager', left_at: '2026-12-28T00:00:00Z' }];
    for (const [paid, left] of [
      [200n, 500n],
      [700n, 0n],
    ] as const) {
      const pool = poolBalance(entries, 'gone', line(paid));
      // The server's figure and this device's own sum say the same.
      for (const b of [managerBudget(pool, null), managerBudget(pool, pool.balance)]) {
        expect(b.left).toBe(left);
        expect(b.given + b.left).toBe(b.budget);
      }
      expect(cashManagers(people, entries, line(paid))).toHaveLength(left === 0n ? 0 : 1);
    }
  });
});

describe('sameTimeZone', () => {
  it('knows an old name of the same zone and tells real differences apart', () => {
    expect(sameTimeZone('Asia/Calcutta', 'Asia/Kolkata')).toBe(true);
    expect(sameTimeZone('Asia/Kolkata', 'Asia/Dubai')).toBe(false);
    // The same clock in January only.
    expect(sameTimeZone('Europe/London', 'Africa/Accra')).toBe(false);
    expect(sameTimeZone('Not/AZone', 'Asia/Dubai')).toBe(false);
  });
});
