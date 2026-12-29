/**
 * Leaving the mailing list from the link in an email, with no account needed.
 *
 * The address and its signature are the whole right to unsubscribe somebody, so they go to the
 * `email-unsubscribe` function and nowhere else: nothing here logs, stores or reports them. That
 * is also why this does not use `friendlyError` (it reports) or the Supabase client (it adds the
 * reader's session, which has nothing to do with the address in the link).
 */
import { SERVER_FUNCTIONS } from '@waves/core';

export interface UnsubscribeLink {
  readonly address: string;
  readonly sig: string;
}

export type UnsubscribeResult = 'done' | 'invalid' | 'failed';

const TIMEOUT_MS = 20_000;

/** Null when the link is cut short or was never one of ours; the server still checks the signature. */
export function readUnsubscribeLink(search: string): UnsubscribeLink | null {
  const query = new URLSearchParams(search);
  const address = (query.get('address') ?? '').trim();
  const sig = (query.get('sig') ?? '').trim();
  return /^[^\s@]+@[^\s@]+$/.test(address) && /^[0-9a-f]{64}$/i.test(sig) ? { address, sig } : null;
}

/** "g•••@example.com": enough to recognise your own address, not to read it over a shoulder. */
export function maskAddress(address: string): string {
  const at = address.lastIndexOf('@');
  const name = [...address.slice(0, at)];
  return `${name.length > 1 ? name[0] : ''}•••${address.slice(at)}`;
}

/** Posts the link as a plain form, which the browser sends without asking permission first. */
export async function unsubscribe(
  link: UnsubscribeLink,
  baseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL,
): Promise<UnsubscribeResult> {
  try {
    const response = await fetch(`${baseUrl}/functions/v1/${SERVER_FUNCTIONS.emailUnsubscribe}`, {
      method: 'POST',
      body: new URLSearchParams({ address: link.address, sig: link.sig }),
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      cache: 'no-store',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (response.ok) return 'done';
    return response.status === 400 ? 'invalid' : 'failed';
  } catch {
    return 'failed';
  }
}
