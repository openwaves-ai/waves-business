/**
 * The expense form's decisions.
 *
 * These are the parts of the add/edit route that quietly rewrite saved facts
 * when they are wrong: the day an expense is filed under, and which of several
 * payers' figures survive a tap. The route renders none of this in a test —
 * mobile's vitest has no renderer by design — so the decisions live in
 * src/lib/expenseForm.ts as plain functions and are checked here.
 */

import { describe, expect, it } from 'vitest';

import { todayIso } from '@/lib/expenseForm';

describe('expenseDateFor', () => {
  it('uses the device local calendar day for 23:30 IST', () => {
    const instant = new Date('2026-11-30T18:00:00.000Z');
    // The instant is 23:30 on Dec 1 in IST; model the device's local getters
    // explicitly so this stays deterministic on CI hosts in other time zones.
    instant.getFullYear = () => 2026;
    instant.getMonth = () => 11;
    instant.getDate = () => 1;
    expect(todayIso(instant)).toBe('2026-12-01');
  });
});
