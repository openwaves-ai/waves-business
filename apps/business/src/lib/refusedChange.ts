/**
 * Which change the server refused, in the person's words: "Vendor: Sharma Traders", not "a change".
 *
 * Pure. It reads the refused change's own payload, because a refused change is kept off the
 * screens (its row is only in the queue), so the payload is the one place its name still is.
 */
import { MutationKind, SyncTable, type MirrorState, type QueuedMutation } from '@waves/core';

export type ChangedThing =
  | 'vendor'
  | 'bill'
  | 'payment'
  | 'advance'
  | 'order'
  | 'client'
  | 'inquiry'
  | 'complaint'
  | 'document'
  | 'entry'
  | 'wages'
  | 'attendance'
  | 'leave'
  | 'calendar'
  | 'task'
  | 'project'
  | 'staff'
  | 'settings';

/** By the part of the kind before the dot (`company_vendor.set` -> `company_vendor`). */
const THINGS: Readonly<Record<string, ChangedThing>> = {
  company_vendor: 'vendor',
  company_vendor_details: 'vendor',
  company_vendor_order: 'order',
  company_client: 'client',
  company_client_note: 'client',
  company_inquiry: 'inquiry',
  company_ticket: 'complaint',
  company_ticket_comment: 'complaint',
  company_doc: 'document',
  company_entry: 'entry',
  company_pool: 'entry',
  company_wage: 'wages',
  company_attendance: 'attendance',
  company_leave: 'leave',
  company_leave_type: 'leave',
  company_holiday: 'calendar',
  company_event: 'calendar',
  company_dates: 'calendar',
  company_calendar: 'calendar',
  company_work: 'task',
  company_project: 'project',
  company_member: 'staff',
  member: 'staff',
  company: 'settings',
  company_details: 'settings',
  company_tag: 'settings',
  company_tags: 'settings',
  company_departments: 'settings',
  group: 'settings',
};

export interface RefusedChange {
  readonly thing: ChangedThing | null;
  /** The vendor, client, task or person it is about, when the phone knows it. */
  readonly name: string | null;
  readonly amountMinor: bigint | null;
}

const text = (value: unknown): string | null =>
  typeof value === 'string' && value.trim() ? value.trim() : null;

type Change = Pick<QueuedMutation, 'kind' | 'payload' | 'groupId'>;

export function refusedChange(
  item: Change,
  mirror: Pick<MirrorState, 'tables'>,
  queue: readonly Change[] = [],
): RefusedChange {
  const p = (item.payload ?? {}) as Record<string, unknown>;
  const row = (table: SyncTable, id: unknown): Record<string, unknown> | undefined =>
    typeof id === 'string'
      ? (mirror.tables[table]?.[id] as Record<string, unknown> | undefined)
      : undefined;
  const scope = item.kind.split('.')[0] ?? '';

  // Review, void, dispute and reply name only the line, so its kind and vendor come from the saved row.
  const line =
    scope === 'company_vendor_entry' ? row(SyncTable.CompanyVendorEntries, p.entryId) : undefined;
  const kind = p.kind ?? line?.kind;
  const thing =
    scope === 'company_vendor_entry'
      ? kind === 'payment' || kind === 'advance'
        ? kind
        : 'bill'
      : (THINGS[scope] ?? null);

  const vendorId = p.vendorId ?? line?.vendor_id;
  // A vendor added offline is not in the mirror yet: its name is in the change that adds it.
  const queuedVendor = queue.find(
    (m) =>
      m.kind === MutationKind.CompanyVendorSet &&
      (m.payload as { vendorId?: unknown }).vendorId === vendorId,
  )?.payload as { name?: unknown } | undefined;
  const member = row(SyncTable.GroupMembers, p.memberId);
  const profile = member?.profile as { display_name?: unknown } | null | undefined;
  const name =
    text(p.name) ??
    text(p.title) ??
    (vendorId
      ? (text(row(SyncTable.CompanyVendors, vendorId)?.name) ?? text(queuedVendor?.name))
      : null) ??
    text(row(SyncTable.CompanyClients, p.clientId)?.name) ??
    text(profile?.display_name) ??
    text(member?.ghost_name);

  const raw = p.amountMinor ?? line?.amount;
  const amount = typeof raw === 'number' || typeof raw === 'string' ? String(raw) : '';
  return { thing, name, amountMinor: /^\d+$/.test(amount) ? BigInt(amount) : null };
}

/** The refused add (or edit) of this vendor, if there is one: what the person typed is still in it. */
export function refusedVendor(
  queue: readonly QueuedMutation[],
  groupId: string,
  vendorId: string,
): { name: string; phone: string | null; category: string | null } | null {
  const item = queue.find(
    (m) =>
      !!m.rejection &&
      m.groupId === groupId &&
      m.kind === MutationKind.CompanyVendorSet &&
      (m.payload as { vendorId?: unknown }).vendorId === vendorId,
  );
  if (!item) return null;
  const p = item.payload as { name: string; phone?: string | null; category?: string | null };
  return { name: p.name, phone: p.phone ?? null, category: p.category ?? null };
}
