import { createClient } from '@supabase/supabase-js';
import { test, expect } from '@playwright/test';

import { removeTestData } from './support/cleanup';

/**
 * An invite link needs an account — against a real Supabase stack (ADR-006
 * amendment, 2026-10-11).
 *
 * Needs a stack with the migrations applied and `business-invite-accept` / `business-invite-mint`
 * served (`supabase start`, `supabase functions serve`), and:
 *
 *   E2E_SUPABASE_URL          e.g. http://127.0.0.1:54321
 *   E2E_SUPABASE_ANON_KEY     the publishable key
 *   E2E_SUPABASE_SERVICE_KEY  the service-role key (to make the two test accounts)
 *
 * The web server is started by playwright.config.ts with those same values, so
 * the page under test talks to the stack. Without them the whole file is
 * skipped, and says why. The mocked spec (`join-requires-account.spec.ts`)
 * covers the page; this covers the server and the round trip.
 *
 *   1. A (a real account) creates a group and mints its invite link.
 *   2. A fresh browser opens the link: Sign up / Log in, no guest option.
 *   3. A bare anonymous caller of the API is refused with ACCOUNT_REQUIRED.
 *   4. B logs in through the real form, lands in the group, and is a member.
 *   5. A guest session left by an older version is signed out, here and on the server, and the
 *      sign-in door follows.
 *   6. That browser opens the link, makes an account, and lands in the group as that account.
 *   7. A reload keeps it there.
 */

const url = process.env.E2E_SUPABASE_URL;
const anonKey = process.env.E2E_SUPABASE_ANON_KEY;
const serviceKey = process.env.E2E_SUPABASE_SERVICE_KEY;
const live = Boolean(url && anonKey && serviceKey);

test.skip(
  !live,
  'needs a running Supabase stack: set E2E_SUPABASE_URL, E2E_SUPABASE_ANON_KEY and E2E_SUPABASE_SERVICE_KEY',
);

const PASSWORD = 'correct-horse-battery-1';
const stamp = Date.now();
const visitors: string[] = [];

test.afterAll(() =>
  removeTestData(
    createClient(url!, serviceKey!, { auth: { persistSession: false } }),
    `-${stamp}@example.com`,
    visitors,
  ),
);

test('a link opened signed out needs sign up or log in, and logging in joins the group', async ({
  browser,
}) => {
  const admin = createClient(url!, serviceKey!, {
    db: { schema: 'business' },
    auth: { persistSession: false },
  });
  const person = async (label: string) => {
    const email = `e2e-join-${label}-${stamp}@example.com`;
    const { data, error } = await admin.auth.admin.createUser({
      email,
      password: PASSWORD,
      email_confirm: true,
    });
    if (error || !data.user) throw error ?? new Error('no user');
    return { id: data.user.id, email };
  };
  const a = await person('a');
  const b = await person('b');

  // 1. A makes a group and an invite link.
  const clientA = createClient(url!, anonKey!, {
    db: { schema: 'business' },
    auth: { persistSession: false },
  });
  const signedA = await clientA.auth.signInWithPassword({ email: a.email, password: PASSWORD });
  expect(signedA.error).toBeNull();
  const created = await clientA.rpc('waves_create_group', {
    p_name: 'E2E join group',
    p_type: 'company',
    p_currency: 'INR',
  });
  expect(created.error).toBeNull();
  const groupId = created.data as string;
  const minted = await clientA.functions.invoke('business-invite-mint', { body: { groupId } });
  expect(minted.error).toBeNull();
  const token = (minted.data as { token: string }).token;

  // 2. A fresh browser opens the link.
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto(`/join#${token}`);
  await expect(page.getByRole('heading', { name: /invited to E2E join group/i })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Sign up to join' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Log in' })).toBeVisible();
  await expect(page.getByRole('button', { name: /guest/i })).toHaveCount(0);

  // 3. The API refuses an anonymous caller outright.
  const anon = createClient(url!, anonKey!, {
    db: { schema: 'business' },
    auth: { persistSession: false },
  });
  const anonSession = await anon.auth.signInAnonymously();
  expect(anonSession.error).toBeNull();
  visitors.push(anonSession.data.user!.id);
  const refused = await anon.functions.invoke('business-invite-accept', {
    body: { token, mode: 'join' },
  });
  expect(refused.error).not.toBeNull();
  const refusal = await (refused.error as { context: Response }).context.json();
  expect(refusal.code).toBe('ACCOUNT_REQUIRED');
  const anonMember = await admin
    .from('group_members')
    .select('id')
    .eq('group_id', groupId)
    .eq('profile_id', anonSession.data.user!.id);
  expect(anonMember.data).toEqual([]);

  // 4. B logs in through the real form, and the join completes by itself.
  await page.getByRole('button', { name: 'Log in' }).click();
  await page.getByPlaceholder('you@email.com').fill(b.email);
  await page.getByPlaceholder('Password').fill(PASSWORD);
  await page.getByRole('button', { name: /^sign in$/i }).click();
  await page.waitForURL(new RegExp(`/c/${groupId}`), { timeout: 30_000 });
  const member = await admin
    .from('group_members')
    .select('id, joined_via')
    .eq('group_id', groupId)
    .eq('profile_id', b.id);
  expect(member.data).toHaveLength(1);
  expect(member.data![0].joined_via).toBe('invite_link');
  await context.close();

  // 5. A guest session an older version left behind: signed out for good, and the door follows.
  const guestContext = await browser.newContext();
  const guestPage = await guestContext.newPage();
  const guestClient = createClient(url!, anonKey!, {
    db: { schema: 'business' },
    auth: { persistSession: false },
  });
  const guestSession = await guestClient.auth.signInAnonymously();
  expect(guestSession.error).toBeNull();
  const guestId = guestSession.data.user!.id;
  visitors.push(guestId);
  const storageKey = `sb-${new URL(url!).hostname.split('.')[0]}-auth-token`;
  await guestPage.addInitScript(
    ([key, value]) => {
      // Once: a reload must find what the page itself left.
      if (window.sessionStorage.getItem('e2e-seeded')) return;
      window.sessionStorage.setItem('e2e-seeded', '1');
      window.localStorage.setItem(key as string, value as string);
    },
    [storageKey, JSON.stringify(guestSession.data.session)],
  );
  await guestPage.goto('/');
  await expect(guestPage.getByRole('button', { name: /^sign in$/i })).toBeVisible();
  await expect
    .poll(() => guestPage.evaluate((key) => window.localStorage.getItem(key), storageKey))
    .toBeNull();
  // The server ended it too, so an old copy of it opens nothing.
  const ended = await guestClient.auth.getUser(guestSession.data.session!.access_token);
  expect(ended.error).not.toBeNull();

  // 6. The same browser opens the invite, makes an account, and is in the group as that account.
  await guestPage.goto(`/join#${token}`);
  await expect(guestPage.getByRole('button', { name: 'Log in' })).toBeVisible();
  await expect(guestPage.getByRole('button', { name: /^join e2e join group$/i })).toHaveCount(0);
  await guestPage.getByRole('button', { name: 'Sign up to join' }).click();
  await guestPage.getByPlaceholder('you@email.com').fill(`e2e-join-new-${stamp}@example.com`);
  await guestPage.getByPlaceholder('Password').fill(PASSWORD);
  await guestPage.getByRole('button', { name: 'Create account' }).click();
  await guestPage.waitForURL(new RegExp(`/c/${groupId}`), { timeout: 30_000 });
  const joined = await admin
    .from('group_members')
    .select('profile_id, joined_via')
    .eq('group_id', groupId)
    .not('profile_id', 'in', `(${a.id},${b.id})`);
  expect(joined.error).toBeNull();
  expect(joined.data).toHaveLength(1);
  expect(joined.data![0]!.joined_via).toBe('invite_link');
  expect(joined.data![0]!.profile_id).not.toBe(guestId);

  // 7. A reload keeps the new account in.
  await guestPage.reload();
  await expect(guestPage).toHaveURL(new RegExp(`/c/${groupId}`));
  await expect(guestPage.getByPlaceholder('Password')).toHaveCount(0);
  await guestContext.close();
});
