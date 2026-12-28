/**
 * An expense edit, as data: what a saved version opens as, and what an edit of
 * it writes.
 *
 * Two screens change a saved bill. The full editor (`group/[id]/add-expense`)
 * changes anything; the expense screen's pop-ups change one field at a time —
 * the day, the note, who paid, the split. Both must write *the same thing* for
 * the same change, or a version written from a pop-up would differ from the one
 * the editor would have written: a dropped receipt link, a lost note, a missing
 * `baseVersionNo` (so no concurrent-edit check), or an `expectedShares` seeded
 * with a different id than the server's (a SHARE_MISMATCH, ADR-009). So the
 * seeding, the split params, the preview and the queued payload all live here,
 * and both screens call them.
 *
 * Pure and React-Native-free, so it is tested directly (test/expenseEdit.test.ts).
 * Money is bigint minor units throughout; nothing here converts currencies — an
 * edit keeps the currency the bill was paid in (ADR-003/004).
 */

import {
  cleanPayee,
  computeShares,
  formatMinorInput,
  serialisePayers,
  unitsSplitParams,
  type CategoryMeta,
  type CurrencyCode,
  type ExpenseLocation,
  type FxRecord,
  type GroupUnits,
  type MemberId,
  type PayerMap,
  type PaymentMethod,
  type SplitParams,
  type UnitsParams,
} from '@waves/core';

import { type ExpenseVersionRow } from '../data/types';
import { entryValues, exactValues, formatEntry, SplitKind, type SplitEntries } from './split';

/** Everything an expense write is made from, in the units the ledger keeps. */
export interface ExpenseEditState {
  amount: bigint;
  description: string;
  category: string | null;
  categoryMeta: CategoryMeta | null;
  /** ISO day (YYYY-MM-DD) the bill is filed under. */
  expenseDate: string;
  /** The time of day chosen for the bill (ISO instant), or null when none was. */
  occurredAt: string | null;
  /** "Paid to": who outside the group the money went to, or null. */
  payee: string | null;
  /** "Work expense (to claim)". */
  reimbursable: boolean;
  /** The currency the bill was paid in — never converted by an edit. */
  currency: string;
  fx: FxRecord | null;
  splitKind: SplitKind;
  /** The group's families for the family editor; null or absent splits per person. */
  byFamily?: GroupUnits | null;
  familyBySize?: boolean;
  /** A saved by-family bill's own composition, kept while an edit leaves the
   *  split alone — so changing the description never re-divides the money by
   *  today's families (or by nobody, with the flag off). The editor clears it
   *  the moment the split or the people change. */
  savedUnits?: UnitsParams | null;
  participants: MemberId[];
  /** What was typed per member, kept apart per kind (see add-expense). */
  weights: SplitEntries;
  percents: SplitEntries;
  exacts: SplitEntries;
  /** Who paid what, in minor units. */
  payers: PayerMap;
  paymentMethod: PaymentMethod;
  location: ExpenseLocation | null;
  /** Which sub-event this spend belongs to (`event-organizer.md`); null for an
   *  untagged expense or a non-Event group. */
  subEventId: string | null;
  /** This expense is a vendor deposit with a balance still owing. */
  isDeposit: boolean;
  /** What is still owed, in minor units of `currency`. Meaningless unless
   *  `isDeposit`, same as `balanceDueDate`. */
  balanceDueMinor: bigint | null;
  /** ISO day (YYYY-MM-DD) the balance above is due, or null for "no known date". */
  balanceDueDate: string | null;
}

/**
 * The split kind a saved `split_type` reopens as. Itemized and adjustment
 * splits have no editor of their own and reopen as equal, as they always have.
 * A by-family split reopens as equal with the family choice on (the editor
 * re-snapshots the current families). A kind this build has never met — a
 * newer server writing an older client — reopens as exact, prefilled from the
 * saved shares, so the bill opens with its real numbers instead of crashing
 * or silently re-splitting.
 */
export function splitKindOf(splitType: SplitParams['kind'] | (string & {})): SplitKind {
  switch (splitType) {
    case 'percent':
      return SplitKind.Percent;
    case 'shares':
      return SplitKind.Shares;
    case 'exact':
      return SplitKind.Exact;
    case 'equal':
    case 'adjustment':
    case 'itemized':
    case 'units':
      return SplitKind.Equal;
    default:
      return SplitKind.Exact;
  }
}

/** A saved split's integers, back as the text somebody would have typed. */
export function textEntries(
  values: Readonly<Record<string, number>>,
  kind: 'shares' | 'percent',
): SplitEntries {
  return Object.fromEntries(
    Object.entries(values).map(([memberId, value]) => [memberId, formatEntry(kind, value)]),
  );
}

/**
 * The saved version as an edit starts from it.
 *
 * Every payer the bill records, not just the first — flattening a several-payer
 * bill to one on open, then saving, would silently rewrite who put money in.
 * The typed split figures come back in the fields they were typed into. A bill
 * with no payer row (never written by this app, but the type allows it) falls
 * back to `fallbackPayer` holding the whole amount, as the editor does.
 */
export function editStateFromVersion(
  version: ExpenseVersionRow,
  fallbackPayer: MemberId | null,
): ExpenseEditState {
  const amount = BigInt(version.amount);
  const payers: PayerMap =
    version.payers.length > 0
      ? new Map(version.payers.map((row) => [row.member_id, BigInt(row.amount)]))
      : fallbackPayer
        ? new Map([[fallbackPayer, amount]])
        : new Map();
  const params = version.split_params;
  return {
    amount,
    description: version.description,
    category: version.category ?? null,
    categoryMeta: (version.category_meta as CategoryMeta | null) ?? null,
    expenseDate: version.expense_date,
    occurredAt: version.occurred_at ?? null,
    payee: version.payee ?? null,
    reimbursable: version.reimbursable === true,
    currency: version.currency,
    fx: (version.fx as FxRecord | null | undefined) ?? null,
    splitKind:
      params.kind === 'units'
        ? params.mode === 'exact'
          ? SplitKind.Exact
          : params.mode === 'percent'
            ? SplitKind.Percent
            : params.weights && params.mode === 'weights'
              ? SplitKind.Shares
              : SplitKind.Equal
        : splitKindOf(version.split_type),
    savedUnits: params.kind === 'units' ? params : null,
    participants: version.shares.map((share) => share.member_id),
    weights:
      params.kind === 'shares' || params.kind === 'units'
        ? textEntries(params.weights ?? {}, 'shares')
        : {},
    percents:
      params.kind === 'percent' || params.kind === 'units'
        ? textEntries(params.basisPoints ?? {}, 'percent')
        : {},
    exacts:
      params.kind === 'exact' || (params.kind === 'units' && params.mode === 'exact')
        ? Object.fromEntries(
            Object.entries(params.amounts ?? {}).map(([memberId, minor]) => [
              memberId,
              formatMinorInput(BigInt(minor), version.currency as CurrencyCode),
            ]),
          )
        : splitKindOf(version.split_type) === SplitKind.Exact
          ? // An unknown kind: the saved shares are the only numbers this build can trust.
            Object.fromEntries(
              version.shares.map((share) => [
                share.member_id,
                formatMinorInput(BigInt(share.amount), version.currency as CurrencyCode),
              ]),
            )
          : {},
    payers,
    paymentMethod: (version.payment_method as PaymentMethod | null) ?? 'cash',
    location: version.location ?? null,
    subEventId: version.sub_event_id ?? null,
    isDeposit: version.is_deposit ?? false,
    balanceDueMinor: version.balance_due_minor == null ? null : BigInt(version.balance_due_minor),
    balanceDueDate: version.balance_due_date ?? null,
  };
}

/** The typed split, as the integers `@waves/core` takes. */
export function splitParamsFor(
  state: Pick<
    ExpenseEditState,
    | 'splitKind'
    | 'weights'
    | 'percents'
    | 'exacts'
    | 'participants'
    | 'currency'
    | 'byFamily'
    | 'familyBySize'
    | 'savedUnits'
  >,
): SplitParams {
  if (state.savedUnits) return state.savedUnits;
  if (state.byFamily) {
    const base = unitsSplitParams(
      state.byFamily,
      state.participants,
      state.splitKind === SplitKind.Equal && state.familyBySize,
    );
    const ids = Object.keys(base.units);
    if (state.splitKind === SplitKind.Shares)
      return { ...base, mode: 'weights', weights: entryValues('shares', state.weights, ids) };
    if (state.splitKind === SplitKind.Percent)
      return { ...base, mode: 'percent', basisPoints: entryValues('percent', state.percents, ids) };
    if (state.splitKind === SplitKind.Exact)
      return { ...base, mode: 'exact', amounts: exactValues(state.exacts, ids, state.currency) };
    return base;
  }
  if (state.splitKind === SplitKind.Shares) {
    return { kind: 'shares', weights: entryValues('shares', state.weights, state.participants) };
  }
  if (state.splitKind === SplitKind.Percent) {
    return {
      kind: 'percent',
      basisPoints: entryValues('percent', state.percents, state.participants),
    };
  }
  if (state.splitKind === SplitKind.Exact) {
    return {
      kind: 'exact',
      amounts: exactValues(state.exacts, state.participants, state.currency),
    };
  }
  return { kind: 'equal' };
}

/**
 * The shares the ledger will compute, with the same engine the server uses and
 * seeded with the expense id (ADR-009) — so the odd paisa lands on the same
 * person here as there. Null while the split cannot be computed yet.
 */
export function previewShares(input: {
  amount: bigint;
  currency: string;
  params: SplitParams;
  participants: readonly MemberId[];
  seed: string;
}): Map<MemberId, bigint> | null {
  if (input.participants.length === 0 || input.amount === 0n) return null;
  try {
    return computeShares({
      amount: input.amount,
      currency: input.currency,
      params: input.params,
      participants: [...input.participants],
      seed: input.seed,
    });
  } catch {
    return null;
  }
}

/**
 * The payload an expense write queues — the one object the full editor and the
 * pop-ups both hand to `mutate(ExpenseUpdate | ExpenseCreate, …)`.
 *
 * `editing` is the version being replaced, or null for a new bill. Fields the
 * forms do not show (the note, the receipt link) are carried through from it:
 * the write nulls every field it is not given, so leaving them out would clear
 * them. `baseVersionNo` lets the server tell a concurrent edit from a normal one
 * (TDR §4.4).
 */
export function expenseWritePayload(input: {
  expenseId: string;
  state: ExpenseEditState;
  editing: ExpenseVersionRow | null | undefined;
}): Record<string, unknown> {
  const { expenseId, state, editing } = input;
  const splitParams = splitParamsFor(state);
  const preview = previewShares({
    amount: state.amount,
    currency: state.currency,
    params: splitParams,
    participants: state.participants,
    seed: expenseId,
  });
  return {
    expenseId,
    // Blank stays blank — no word nobody typed goes into the ledger.
    description: state.description.trim(),
    category: state.category,
    categoryMeta: state.categoryMeta,
    expenseDate: state.expenseDate,
    occurredAt: state.occurredAt,
    // Always sent: '' is "no payee" and clears one an earlier version had. An
    // absent field means "this build does not know about it" and keeps it.
    payee: cleanPayee(state.payee) ?? '',
    // Always sent: the form shows the real value, so false is a decision too.
    reimbursable: state.reimbursable,
    currency: state.currency,
    amount: state.amount.toString(),
    fx: state.fx,
    splitParams,
    participants: state.participants,
    // Every payer, with anybody down for nothing left out.
    payers: serialisePayers(state.payers),
    paymentMethod: state.paymentMethod,
    location: state.location,
    subEventId: state.subEventId,
    isDeposit: state.isDeposit,
    balanceDueMinor: state.balanceDueMinor == null ? null : state.balanceDueMinor.toString(),
    balanceDueDate: state.balanceDueDate,
    notes: editing?.notes ?? undefined,
    receiptId: editing?.receipt_id ?? undefined,
    receiptShareUrl: editing?.receipt_share_url ?? undefined,
    expectedShares: preview
      ? Object.fromEntries([...preview].map(([id, share]) => [id, share.toString()]))
      : undefined,
    baseVersionNo: editing?.version_no ?? null,
  };
}

export function canEditInline(splitType: SplitParams['kind']): boolean {
  return (
    splitType === 'equal' ||
    splitType === 'shares' ||
    splitType === 'percent' ||
    splitType === 'exact'
  );
}
