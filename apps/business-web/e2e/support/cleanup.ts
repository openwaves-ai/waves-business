import type { SupabaseClient } from '@supabase/supabase-js';

/**
 * Takes away what one run of a live spec made: the accounts whose email ends in `emailEnd`
 * (each spec's own time stamp, so nobody else's), the anonymous visitors named in `alsoIds`,
 * and the businesses those accounts created.
 *
 * The activity log is append-only, so a business cannot be erased: it is marked deleted and its
 * invites are switched off, as when an owner deletes it. That comes first, because the server
 * refuses to delete the last owner of a business that is still open.
 */
export async function removeTestData(
  admin: SupabaseClient,
  emailEnd: string,
  alsoIds: string[] = [],
): Promise<void> {
  if (!/\d{13}@example\.com$/.test(emailEnd))
    throw new Error(`not one run's accounts: ${emailEnd}`);
  const ids = [...alsoIds];
  for (let page = 1; ; page += 1) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    ids.push(...data.users.filter((u) => u.email?.endsWith(emailEnd)).map((u) => u.id));
    if (data.users.length < 200) break;
  }
  if (ids.length === 0) return;

  const business = admin.schema('business');
  const now = new Date().toISOString();
  const made = await business
    .from('groups')
    .update({ deleted_at: now })
    .in('created_by', ids)
    .is('deleted_at', null)
    .select('id');
  if (made.error) throw made.error;
  const off = await business
    .from('invites')
    .update({ revoked_at: now })
    .in(
      'group_id',
      made.data.map((g) => g.id),
    );
  if (off.error) throw off.error;
  for (const id of ids) {
    const { error } = await admin.auth.admin.deleteUser(id);
    if (error) throw error;
  }
}
