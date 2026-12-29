/**
 * Waves Business may touch two things on the shared project: its own schema, and the account.
 * This reads every backend call in the apps and fails on one that reaches anything else, such as a
 * table of personal Waves (ADR 0003).
 */
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import { SERVER_FUNCTIONS } from '@waves/core';
import business from './backend/business-names.json';
import { scanText, scanTree, type BackendCall } from './backend/scan';

const ROOT = fileURLToPath(new URL('../../..', import.meta.url));

/** The account shared with personal Waves. Adding a name here is a decision, not a fix. */
const ACCOUNT_TABLES = new Set([
  'agent_client_modes',
  'app_config',
  'app_notices',
  'contact_unlinks',
  'country_settings',
  'feature_flag_allowlist',
  'feature_flags',
  'profiles',
  'subscriptions',
]);
const ACCOUNT_FUNCTIONS = new Set([
  'waves_agent_session',
  'waves_list_devices',
  'waves_my_plan',
  'waves_my_profile',
  'waves_redeem_promo',
  'waves_register_device',
  'waves_set_agent_read_only',
  'waves_sign_out_other_devices',
  'waves_submit_feedback',
  'waves_track_event',
]);

/** Strings that look like a function name and are a cookie, a storage key or a store product. */
const KEYS = new Set([
  'waves_ref',
  'waves_signed_in',
  'waves_company_slot_monthly',
  'waves_company_storage_1gb',
  'waves_company_storage_5gb',
]);

/** Addresses that name the REST path without calling it. */
const ADDRESSES = new Set([
  // Picks the calls that get a time limit.
  'apps/business/src/lib/fetchWithTimeout.ts /rest/v1/',
  // Called without the client on purpose: the client would add the reader's session to somebody's link.
  'apps/business-web/src/lib/unsubscribe.ts functions/v1/${SERVER_FUNCTIONS.emailUnsubscribe}',
]);

/** Calls whose name is worked out at run time. The names themselves are checked as strings. */
const COMPUTED = new Set<string>([
  'apps/business/src/data/companyFiles.ts name',
  'apps/business/src/data/companyTwoStep.ts name',
  'apps/business/src/lib/backend/index.ts name',
  'apps/business-web/src/lib/company/files.ts name',
  'packages/api-client/src/client.ts name',
]);

const tables = new Set(business.tables);
const functions = new Set(business.functions);

function problem(call: BackendCall): string | null {
  const say = (why: string) => `${call.where}  ${call.name.slice(0, 80)}  ${why}`;
  switch (call.kind) {
    case 'raw':
      return ADDRESSES.has(`${call.where.split(':')[0]} ${call.name}`)
        ? null
        : say('goes around the client; use the client or SERVER_FUNCTIONS');
    case 'client':
      return call.literal ? null : say('is not created with db: { schema: BUSINESS_SCHEMA }');
    case 'realtime':
      return call.literal ? null : say('does not listen to BUSINESS_SCHEMA');
    case 'edge': {
      const known = /^(?:`\$\{)?SERVER_FUNCTIONS\.(\w+)(?:$|\}\?)/.exec(call.name);
      if (known && known[1]! in SERVER_FUNCTIONS) return null;
      return COMPUTED.has(`${call.where.split(':')[0]} ${call.name}`)
        ? null
        : say('is not taken from SERVER_FUNCTIONS');
    }
    case 'name':
      return KEYS.has(call.name) || functions.has(call.name) || ACCOUNT_FUNCTIONS.has(call.name)
        ? null
        : say('is neither a business function nor a shared account one');
    default: {
      if (!call.literal)
        return COMPUTED.has(`${call.where.split(':')[0]} ${call.name}`)
          ? null
          : say('is computed; name it plainly or list it in COMPUTED');
      const [own, shared] =
        call.kind === 'table' ? [tables, ACCOUNT_TABLES] : [functions, ACCOUNT_FUNCTIONS];
      if (call.account)
        return shared.has(call.name) ? null : say('is not on the shared account list');
      return own.has(call.name) ? null : say('is not in the business schema');
    }
  }
}

const APPS = [
  'apps/business/src',
  'apps/business/modules',
  'apps/business/plugins',
  'apps/business-web/src',
  'apps/agent-mcp/src',
  'packages/api-client/src',
];

describe('calls to the backend', () => {
  it('reach only the business schema and the shared account', () => {
    const calls = scanTree(ROOT, APPS);
    expect(calls.length).toBeGreaterThan(200);
    expect(calls.map(problem).filter(Boolean).join('\n')).toBe('');
  }, 60_000);

  it.each([
    ["db.from('expenses')", 'a personal table'],
    ["db.rpc('waves_record_settlement', {})", 'a personal function'],
    ["db.from('profiles').update({})", 'nothing: colleagues are readable'],
    ["accountDb(db).from('groups')", 'a business table through the account door'],
    ["db.functions.invoke('sync')", 'a function not in the map'],
    ['createClient(url, key, {})', 'a client on the wrong schema'],
    ['fetch(`${url}/rest/v1/groups`)', 'a hand-written address'],
    ["channel.on('postgres_changes', { schema: 'public' }, f)", 'live changes of personal data'],
  ])('would catch %s (%s)', (source, what) => {
    const found = scanText(source, 'x.ts').map(problem).filter(Boolean);
    if (what.startsWith('nothing')) expect(found).toEqual([]);
    else expect(found.length).toBeGreaterThan(0);
  });
});
