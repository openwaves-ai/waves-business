/**
 * Where Waves Business keeps its data on the shared Supabase project (ADR 0003).
 *
 * Everything about a business lives in the Postgres schema `business`. A client is created with
 * `db: { schema: BUSINESS_SCHEMA }`, so a plain `.from()` or `.rpc()` can only reach business data.
 * The account (profile, signed-in devices, two-step, app settings) is shared with personal Waves
 * and stays in `public`; the only way there is `accountDb(client)`.
 *
 * `packages/api-client/test/backend-calls.test.ts` checks every call in the apps against this.
 */

/** The schema that holds businesses, their staff and every company record. */
export const BUSINESS_SCHEMA = 'business';

/** The schema that holds the account shared with personal Waves. */
export const ACCOUNT_SCHEMA = 'public';

/** The one door to the shared account tables and functions. */
export function accountDb<T>(client: { schema(name: typeof ACCOUNT_SCHEMA): T }): T {
  return client.schema(ACCOUNT_SCHEMA);
}

/**
 * Every server function the apps call, by what it does. The deployed name is written here only.
 * `business-*` functions read and write the `business` schema; the rest act on the shared account
 * or hold no ledger data at all.
 */
export const SERVER_FUNCTIONS = {
  sync: 'business-sync',
  files: 'business-r2-sign',
  inviteAccept: 'business-invite-accept',
  exportData: 'business-export-data',
  receiptParse: 'business-receipt-parse',
  market: 'business-market',
  twoStepAuthenticator: 'business-two-step-authenticator',
  twoStepTrust: 'business-two-step-trust',
  // Shared with personal Waves.
  accountDelete: 'account-delete',
  /** Changing one's own profile photo, which is the account's file. */
  accountFiles: 'r2-sign',
  contactUnlink: 'contact-unlink',
  /** Stops the emails of both apps to an address. Its right is the signature in the emailed link. */
  emailUnsubscribe: 'email-unsubscribe',
  fxRate: 'fx-rate',
  phoneVerify: 'phone-verify',
  twoStepVerify: 'two-step-verify',
} as const;

export type ServerFunction = (typeof SERVER_FUNCTIONS)[keyof typeof SERVER_FUNCTIONS];
