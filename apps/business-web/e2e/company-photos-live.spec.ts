import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { test, expect as baseExpect, type BrowserContext, type Page } from '@playwright/test';

import { removeTestData } from './support/cleanup';
import { sendToStandIn } from './support/storage';

const expect = baseExpect.configure({ timeout: 20_000 });

/**
 * PNG pictures, which is what a screenshot is, through the screens: a photo on a vendor line, and
 * the business logo both when the business is made and later in Settings. Task photos are in
 * company-employee-live.spec.ts.
 *
 * Needs E2E_SUPABASE_URL / _ANON_KEY / _SERVICE_KEY, and E2E_PHOTOS=1 where the target has photo
 * storage; a local stack has none, so E2E_R2_SIGN_URL names the stand-in (support/r2-standin.mjs).
 */
const url = process.env.E2E_SUPABASE_URL;
const anonKey = process.env.E2E_SUPABASE_ANON_KEY;
const serviceKey = process.env.E2E_SUPABASE_SERVICE_KEY;
const signer = process.env.E2E_R2_SIGN_URL;

test.skip(
  !(url && anonKey && serviceKey && process.env.E2E_PHOTOS === '1'),
  'needs a Supabase stack with photo storage: set E2E_SUPABASE_* and E2E_PHOTOS=1',
);

const PASSWORD = 'correct-horse-battery-1';
const stamp = Date.now();
const COMPANY = `E2E Photo Co ${stamp}`;
const picture = (name: string) => ({
  name,
  mimeType: 'image/png',
  buffer: Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
    'base64',
  ),
});

let admin: SupabaseClient<any, any, any>;
let context: BrowserContext;
let page: Page;
let groupId = '';

/** The stored logo's path, once its bytes are confirmed as uploaded; empty until then. */
async function savedLogo(): Promise<string> {
  const group = await admin.from('groups').select('photo_path').eq('id', groupId).single();
  expect(group.error).toBeNull();
  const path = (group.data!.photo_path as string | null) ?? '';
  if (!path) return '';
  const stored = await admin
    .from('storage_objects')
    .select('pending')
    .eq('logical_bucket', 'group-photos')
    .eq('path', path);
  expect(stored.error).toBeNull();
  return stored.data![0]?.pending === false ? path : '';
}

test.describe.serial('PNG pictures', () => {
  test.beforeAll(async ({ browser }) => {
    admin = createClient(url!, serviceKey!, {
      db: { schema: 'business' },
      auth: { persistSession: false },
    });
    const email = `e2e-photos-owner-${stamp}@example.com`;
    const made = await admin.auth.admin.createUser({
      email,
      password: PASSWORD,
      email_confirm: true,
    });
    if (made.error) throw made.error;
    const named = await admin
      .schema('public')
      .from('profiles')
      .update({ display_name: 'Olivia Owner' })
      .eq('id', made.data.user.id);
    if (named.error) throw named.error;

    context = await browser.newContext();
    if (signer) await sendToStandIn(context, signer);
    page = await context.newPage();
    await page.goto('/');
    await page.getByPlaceholder('you@email.com').fill(email);
    await page.getByPlaceholder('Password').fill(PASSWORD);
    await page.getByRole('button', { name: /^sign in$/i }).click();
    await expect(page.getByPlaceholder('Password')).toHaveCount(0);
  });

  test.afterAll(async () => {
    await context?.close();
    await removeTestData(admin, `-${stamp}@example.com`);
  });

  test('a new business takes a logo', async () => {
    // A failed logo is only told in a browser dialog; the business is made either way.
    const dialogs: string[] = [];
    page.on('dialog', (d) => {
      dialogs.push(d.message());
      void d.accept();
    });
    await page.goto('/companies/new');
    await page.getByLabel('Business name').fill(COMPANY);
    await page.getByLabel('Logo (optional)').setInputFiles(picture('logo.png'));
    await page.getByRole('button', { name: 'Create business' }).click();
    await page.waitForURL(/\/c\/[0-9a-f-]{36}/);
    groupId = page.url().match(/\/c\/([0-9a-f-]{36})/)![1]!;
    expect(dialogs).toEqual([]);
    expect(await savedLogo()).not.toBe('');
  });

  test('Settings replaces the logo', async () => {
    const before = await savedLogo();
    await page.goto(`/c/${groupId}/settings`);
    await page.getByLabel('Upload', { exact: true }).setInputFiles(picture('logo-2.png'));
    await expect(page.getByText('Logo updated')).toBeVisible();
    const after = await savedLogo();
    expect(after).not.toBe('');
    expect(after).not.toBe(before);
  });

  test('a vendor line takes a photo and shows it', async () => {
    await page.goto(`/c/${groupId}/vendors/new`);
    await page.getByLabel(/^Name \*/).fill('Murugan Traders');
    await page.getByRole('button', { name: 'Save Vendor' }).click();
    await page.waitForURL(new RegExp(`/c/${groupId}/vendors/[0-9a-f-]{36}$`));
    await page.getByRole('button', { name: 'Add bill' }).click();
    await page.getByLabel('Amount', { exact: true }).fill('1200');
    await page.getByLabel('Choose photo').last().setInputFiles(picture('bill.png'));
    await page.getByRole('button', { name: 'Add bill' }).last().click();

    const attached = async () => {
      const { data, error } = await admin
        .from('company_vendor_entry_attachments')
        .select('id, entry_id')
        .eq('group_id', groupId)
        .is('deleted_at', null);
      expect(error).toBeNull();
      return data!;
    };
    await expect.poll(async () => (await attached()).length).toBe(1);

    // And one more on the saved line, from its own page.
    await page.goto(`${page.url().split('?')[0]}/entry/${(await attached())[0]!.entry_id}`);
    const shown = page.getByRole('img', { name: 'Photos' });
    await expect(shown).toHaveCount(1);
    await page.getByLabel('Choose photo').setInputFiles(picture('bill-2.png'));
    await expect(shown).toHaveCount(2);
    expect(await attached()).toHaveLength(2);
    for (const img of await shown.all())
      await expect.poll(() => img.evaluate((e: HTMLImageElement) => e.naturalWidth)).toBe(1);
  });
});
