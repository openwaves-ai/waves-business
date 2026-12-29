import { describe, expect, it } from 'vitest';
import {
  companyEntryFromRow,
  emptyMirror,
  materialiseAttendance,
  materialiseAttendanceTouches,
  reconcile,
  SyncTable,
  unpaidBeforeText,
  unpaidDaysBefore,
  wageChangesAfterPayment,
  wageChangeText,
  type CompanyEntry,
  type MirrorState,
  type QueuedMutation,
} from '../src';

const RULE = { leave: [], holidays: [], paidHolidays: false, paidLeave: false } as never;
const PAID_AT = '2026-12-29T10:00:00Z';
const EARLY = '2026-12-27T09:00:00Z';
const LATE = '2026-12-29T18:00:00Z';

const payment = (extra: object = {}): CompanyEntry =>
  companyEntryFromRow({
    id: 'pay',
    group_id: 'g',
    member_id: 'ravi',
    entry_kind: 'wage_payment',
    amount: 80000,
    currency: 'INR',
    occurred_on: '2026-12-29',
    status: 'approved',
    created_at: PAID_AT,
    period_start: '2026-12-23',
    period_end: '2026-12-29',
    calc_mode: 'days_rate',
    days: '1',
    rate_minor: 80000,
    ...extra,
  } as never);

type Row = [day: string, status: string, at: { made?: string; changed?: string; gone?: string }];
const mirror = (rows: readonly Row[]): MirrorState =>
  reconcile(
    emptyMirror(),
    rows.map(([day, status, at], i) => ({
      table: SyncTable.CompanyAttendance,
      groupId: 'g',
      seq: i + 1,
      row: {
        id: `a${i}`,
        group_id: 'g',
        member_id: 'ravi',
        day,
        status,
        note: null,
        created_at: at.made ?? EARLY,
        updated_at: at.gone ?? at.changed ?? at.made ?? EARLY,
        deleted_at: at.gone ?? null,
      },
    })),
  ).state;
const changes = (
  rows: readonly Row[],
  entries: readonly CompanyEntry[] = [payment()],
  queue: readonly QueuedMutation[] = [],
) => {
  const state = mirror(rows);
  return wageChangesAfterPayment({
    entries,
    touches: materialiseAttendanceTouches(state, queue, { groupId: 'g' }),
    marks: materialiseAttendance(state, queue, { groupId: 'g' }).values(),
    rule: RULE,
    memberId: 'ravi',
    start: '2026-12-23',
    end: '2026-12-29',
  });
};
const queued = (day: string, status: string | null, at: string, extra: object = {}) =>
  ({
    clientMutationId: day,
    kind: 'company_attendance.set',
    groupId: 'g',
    payload: { memberId: 'ravi', day, status, note: null },
    seq: 1,
    clientCreatedAt: at,
    ...extra,
  }) as unknown as QueuedMutation;

const WORKED: Row = ['2026-12-27', 'present', {}];

describe('attendance changed after the wage was paid', () => {
  it('says nothing when the payment covers what is marked', () => {
    expect(changes([WORKED])).toEqual([]);
  });

  it('a day marked after the payment', () => {
    expect(changes([WORKED, ['2026-12-28', 'present', { made: LATE }]])).toEqual([
      {
        entryId: 'pay',
        kind: 'under',
        certain: true,
        days: ['2026-12-28'],
        unit: 'days',
        paid: '1',
        now: '2',
        last: true,
      },
    ]);
  });

  it('a half day raised to a full one: known to have changed, the numbers tell the rest', () => {
    const [change] = changes(
      [['2026-12-27', 'present', { changed: LATE }]],
      [payment({ days: '0.50' })],
    );
    expect(change).toMatchObject({ kind: 'under', certain: false, paid: '0.5', now: '1' });
  });

  it('a mark removed after the payment: paid too much', () => {
    const [change] = changes([['2026-12-27', 'present', { gone: LATE }]]);
    expect(change).toMatchObject({ kind: 'over', certain: true, now: '0', days: ['2026-12-27'] });
  });

  it('a full day lowered to absent after the payment: paid too much', () => {
    const [change] = changes([['2026-12-27', 'absent', { changed: LATE }]]);
    expect(change).toMatchObject({ kind: 'over', certain: false, now: '0' });
  });

  it('never because the payer typed another number of days', () => {
    expect(changes([WORKED], [payment({ days: '5' })])).toEqual([]);
    expect(changes([WORKED, ['2026-12-28', 'present', {}]])).toEqual([]);
    // Paid for 5 with one day marked; a day marked absent since was never what was paid.
    expect(
      changes([WORKED, ['2026-12-28', 'absent', { made: LATE }]], [payment({ days: '5' })]),
    ).toEqual([]);
    // Paid ahead for the day that was marked later.
    expect(
      changes([WORKED, ['2026-12-28', 'present', { made: LATE }]], [payment({ days: '2' })]),
    ).toEqual([]);
  });

  it('nothing once the payment is undone, or for a day outside its period', () => {
    const late: Row = ['2026-12-28', 'present', { made: LATE }];
    expect(changes([WORKED, late], [payment({ deleted_at: LATE })])).toEqual([]);
    expect(changes([WORKED, ['2026-12-30', 'present', { made: LATE }]])).toEqual([]);
  });

  it('nothing for a fixed amount, which does not depend on days', () => {
    expect(
      changes(
        [WORKED, ['2026-12-28', 'present', { made: LATE }]],
        [payment({ calc_mode: 'fixed_monthly', days: null, rate_minor: null })],
      ),
    ).toEqual([]);
  });

  it('a payment with a later one after it cannot be undone', () => {
    const later = payment({ id: 'next', period_start: '2026-12-30', period_end: '2026-12-30' });
    const [change] = changes(
      [WORKED, ['2026-12-28', 'present', { made: LATE }]],
      [payment(), later],
    );
    expect(change).toMatchObject({ entryId: 'pay', last: false });
  });

  it('offline: a mark still on this phone counts from when it was tapped', () => {
    expect(changes([WORKED], undefined, [queued('2026-12-28', 'present', LATE)])).toMatchObject([
      { kind: 'under', certain: true, now: '2' },
    ]);
    expect(changes([WORKED], undefined, [queued('2026-12-27', null, LATE)])).toMatchObject([
      { kind: 'over', now: '0' },
    ]);
    // A refused one never happened.
    expect(
      changes([WORKED], undefined, [
        queued('2026-12-28', 'present', LATE, { rejection: { code: 'x', message: 'x' } }),
      ]),
    ).toEqual([]);
  });

  it('a person who left still shows it: the rule looks at the payment, not at membership', () => {
    const [change] = changes([WORKED, ['2026-12-28', 'half', { made: LATE }]]);
    expect(change).toMatchObject({ kind: 'under', now: '1.5' });
  });

  it('speaks four languages, and offers undo only where it can work', () => {
    const [change] = changes([WORKED, ['2026-12-28', 'present', { made: LATE }]]);
    for (const lang of ['en', 'hi', 'ta', 'ar']) {
      const can = wageChangeText(change!, lang, (d) => d, true);
      expect(can.text).toContain('2026-12-28');
      expect(can.text).not.toContain('{');
      expect(can.action).toBeTruthy();
      expect(wageChangeText(change!, lang, (d) => d, false).action).toBeNull();
      expect(wageChangeText({ ...change!, last: false }, lang, (d) => d, true).action).toBeNull();
    }
    expect(wageChangeText(change!, 'en', () => 'Dec 28', true).text).toBe(
      'Marked after payment: Dec 28. Days paid: 1. Days marked now: 2. Some work may be unpaid.',
    );
  });
});

describe('worked days before a first payment', () => {
  const marks = [
    { memberId: 'ravi', day: '2026-12-10', status: 'absent' as const },
    { memberId: 'ravi', day: '2026-12-12', status: 'half' as const },
    { memberId: 'ravi', day: '2026-12-15', status: 'present' as const },
    { memberId: 'ravi', day: '2026-12-24', status: 'present' as const },
    { memberId: 'meena', day: '2026-12-01', status: 'present' as const },
  ];
  it('finds the first worked day and how many there are', () => {
    expect(unpaidDaysBefore([], marks, 'ravi', '2026-12-23')).toEqual({
      from: '2026-12-12',
      days: '1.5',
    });
    expect(unpaidDaysBefore([], marks, 'ravi', '2026-12-12')).toBeNull();
  });
  it('is only asked of somebody never paid, or whose payment was undone', () => {
    expect(unpaidDaysBefore([payment()], marks, 'ravi', '2026-12-23')).toBeNull();
    expect(
      unpaidDaysBefore([payment({ deleted_at: LATE })], marks, 'ravi', '2026-12-23'),
    ).not.toBeNull();
  });
  it('speaks four languages', () => {
    for (const lang of ['en', 'hi', 'ta', 'ar']) {
      const said = unpaidBeforeText({ from: '2026-12-12', days: '1.5' }, lang, (d) => d);
      expect(said.text + said.action).not.toContain('{');
      expect(said.action).toContain('2026-12-12');
    }
  });
});
