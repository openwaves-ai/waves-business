import { createHash, randomBytes } from 'node:crypto';

import { createClient } from '@supabase/supabase-js';
import { test, expect } from '@playwright/test';

import { removeTestData } from './support/cleanup';

/**
 * Invites that must not open a business, against a real local stack: one of the personal Waves app,
 * an expired one and a revoked one. Needs the same variables as `join-live.spec.ts`. Test data only.
 *
 * Asks for an invite about 29 times (`next dev` runs each effect twice) and the server allows 30 an hour from
 * one address, so run it once an hour, on its own.
 */

const url = process.env.E2E_SUPABASE_URL;
const anonKey = process.env.E2E_SUPABASE_ANON_KEY;
const serviceKey = process.env.E2E_SUPABASE_SERVICE_KEY;
const local = /^http:\/\/(127\.0\.0\.1|localhost)[:/]/.test(url ?? '');

test.skip(
  !(local && anonKey && serviceKey),
  'needs a LOCAL Supabase stack: set E2E_SUPABASE_URL, E2E_SUPABASE_ANON_KEY and E2E_SUPABASE_SERVICE_KEY',
);
test.describe.configure({ mode: 'serial' });

const PASSWORD = 'correct-horse-battery-1';
const stamp = Date.now();
const options = { auth: { persistSession: false } };
const DAY = 86_400_000;

const WORDS = {
  en: [/This invite is not valid for a business/, /personal Waves app/],
  ta: [/இந்த அழைப்பு ஒரு வணிகத்திற்குச் செல்லாது/, /தனிப்பட்ட Waves/],
  hi: [/यह निमंत्रण किसी बिज़नेस के लिए मान्य नहीं है/, /निजी Waves/],
  ar: [/هذه الدعوة غير صالحة لأي شركة/, /Waves الشخصي/],
} as const;

let userId = '';
let session: unknown;
let personalGroup = '';
let company = '';
const tokens: Record<string, string> = {};

const admin = () => createClient(url!, serviceKey!, options);
const businessAdmin = () =>
  createClient(url!, serviceKey!, { ...options, db: { schema: 'business' } });
const hash = (token: string) => createHash('sha256').update(token).digest('hex');
const must = <T>(answer: { data: T; error: unknown }): T => {
  expect(answer.error).toBeNull();
  return answer.data;
};

test.beforeAll(async () => {
  const account = async (label: string) => {
    const email = `e2e-invalid-${label}-${stamp}@example.com`;
    const made = await admin().auth.admin.createUser({
      email,
      password: PASSWORD,
      email_confirm: true,
    });
    const client = createClient(url!, anonKey!, options);
    const signed = await client.auth.signInWithPassword({ email, password: PASSWORD });
    expect(signed.error).toBeNull();
    return { id: made.data.user!.id, client, session: signed.data.session };
  };
  const owner = await account('owner');
  const visitor = await account('visitor');
  // With a name, the page does not stop to ask for one.
  await admin().from('profiles').update({ display_name: 'E2E Visitor' }).eq('id', visitor.id);
  userId = visitor.id;
  session = visitor.session;

  const args = { p_currency: 'INR' };
  personalGroup = must(
    await owner.client.rpc('waves_create_group', {
      ...args,
      p_name: 'E2E personal',
      p_type: 'trip',
    }),
  ) as string;
  company = must(
    await owner.client
      .schema('business')
      .rpc('waves_create_group', { ...args, p_name: 'E2E company', p_type: 'company' }),
  ) as string;
  for (const kind of ['personal', 'expired', 'revoked', 'live'])
    tokens[kind] = randomBytes(24).toString('base64url');
  const row = (kind: string, groupId: string, over: object = {}) => ({
    group_id: groupId,
    token_hash: hash(tokens[kind]!),
    created_by: owner.id,
    expires_at: new Date(Date.now() + DAY).toISOString(),
    ...over,
  });
  must(await admin().from('invites').insert(row('personal', personalGroup)));
  must(
    await businessAdmin()
      .from('invites')
      .insert(
        [
          row('live', company),
          row('expired', company, { expires_at: new Date(Date.now() - DAY).toISOString() }),
          row('revoked', company, { revoked_at: new Date().toISOString() }),
        ].map((r) => ({ revoked_at: null, ...r })),
      ),
  );
});

// The activity log is append-only, so a group cannot be erased: it is marked deleted, and its invites are off.
test.afterAll(async () => {
  const now = new Date().toISOString();
  for (const [client, id] of [
    [admin(), personalGroup],
    [businessAdmin(), company],
  ] as const) {
    if (!id) continue;
    must(await client.from('invites').update({ revoked_at: now }).eq('group_id', id));
    must(await client.from('groups').update({ deleted_at: now }).eq('id', id));
  }
  await removeTestData(admin(), `-${stamp}@example.com`);
});

/** Nobody joined and no use was counted, in Business or in Waves. */
async function nothingJoined() {
  for (const client of [admin(), businessAdmin()]) {
    expect(must(await client.from('group_members').select('id').eq('profile_id', userId))).toEqual(
      [],
    );
    const used = must(
      await client
        .from('invites')
        .select('id')
        .in('token_hash', Object.values(tokens).map(hash))
        .gt('use_count', 0),
    );
    expect(used).toEqual([]);
  }
}

test('the page does open a live business invite', async ({ page }) => {
  await page.goto(`/join#${tokens.live}`);
  await expect(page.getByRole('heading', { name: /invited to E2E company/i })).toBeVisible();
});

test('the personal invite is a live one in Waves itself', async () => {
  const answer = await createClient(url!, anonKey!, options).functions.invoke('invite-accept', {
    body: { token: tokens.personal, mode: 'preview' },
  });
  expect(answer.error).toBeNull();
  expect(answer.data.group.name).toBe('E2E personal');
});

for (const [language, [title, why]] of Object.entries(WORDS)) {
  test.describe(language, () => {
    test.use({ locale: language, extraHTTPHeaders: { 'Accept-Language': language } });

    for (const kind of ['personal', 'expired', 'revoked'] as const) {
      test(`${kind} invite: plain words, nothing joined`, async ({ page }) => {
        // Signed in and asked to join at once: the strongest form of opening the link.
        await page.addInitScript(
          ([key, value]) => localStorage.setItem(key as string, value as string),
          [`sb-${new URL(url!).hostname.split('.')[0]}-auth-token`, JSON.stringify(session)],
        );
        if (kind === 'personal') {
          await page.goto('/join');
          await page
            .locator('main input[autocomplete=url]')
            .fill(`https://app.wavs.co.in/join#${tokens.personal}`);
          await page.locator('main form button[type=submit]').click();
        } else {
          await page.goto(`/join?resume=1#${tokens[kind]}`);
        }
        await expect(page.locator('html')).toHaveAttribute('lang', language);
        await expect(page.getByRole('heading', { name: title })).toBeVisible();
        await expect(page.getByText(why)).toBeVisible();
        const shown = await page.locator('main').innerText();
        expect(shown).not.toMatch(/INVITE_INVALID|no longer valid|non-2xx|404|Error|E2E/);
        await nothingJoined();
      });
    }
  });
}

test('the server refuses to join with each of them', async () => {
  const client = createClient(url!, anonKey!, options);
  await client.auth.setSession(session as { access_token: string; refresh_token: string });
  for (const kind of ['personal', 'expired', 'revoked']) {
    const answer = await client.functions.invoke('business-invite-accept', {
      body: { token: tokens[kind], mode: 'join' },
    });
    expect((await (answer.error as { context: Response }).context.json()).code).toBe(
      'INVITE_INVALID',
    );
  }
  await nothingJoined();
});
