import { supabase } from '@/lib/waves';

/**
 * An admin removing someone. The RPC stamps the removal, so the activity trail
 * says "removed" rather than "left" (a plain `left_at` update reads as leaving).
 */
export async function removeMember(memberId: string): Promise<void> {
  const { error } = await supabase.rpc('waves_remove_member', { p_member_id: memberId });
  if (error) throw error;
}
