import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { test, expect as baseExpect, type Page } from '@playwright/test';

import { removeTestData } from './support/cleanup';

const expect = baseExpect.configure({ timeout: 20_000 });

/**
 * One building contractor's business from the first screen to a paid bill, by hand, through the
 * real screens, on a phone, a tablet and a computer. Nothing is seeded except the owner's account:
 * the workers have no app, which is the usual case on a site.
 *
 * Figures (INR): Ravi 900 a day, present today; Suresh 800 a day, half day today (400).
 * Wages 1,300. Cement on credit 12,000, of which 5,000 is paid. Estimate 10 x 4,500 = 45,000,
 * GST 18% = 8,100, total 53,100; 20,000 received, 33,100 left, then the rest.
 *
 * Needs a local Supabase stack, like the other live specs; skipped without one.
 */

const url = process.env.E2E_SUPABASE_URL;
const anonKey = process.env.E2E_SUPABASE_ANON_KEY;
const serviceKey = process.env.E2E_SUPABASE_SERVICE_KEY;

test.skip(
  !(url && anonKey && serviceKey),
  'needs a running Supabase stack: set E2E_SUPABASE_URL, E2E_SUPABASE_ANON_KEY and E2E_SUPABASE_SERVICE_KEY',
);

// A new business takes the visitor's own currency, and the amounts below are in rupees.
test.use({ locale: 'en-IN' });

const PASSWORD = 'correct-horse-battery-1';
const inr = (n: number) => new RegExp(`₹\\s?${n.toLocaleString('en-IN')}(\\.00)?(?![\\d,])`);

const SIZES = [
  { name: 'phone', width: 390, height: 844 },
  { name: 'tablet', width: 820, height: 1180 },
  { name: 'computer', width: 1366, height: 768 },
] as const;

/** A sideways scrollbar is the usual way a screen breaks on a small device. */
async function fits(page: Page, where: string) {
  const wide = await page.evaluate(() => {
    const width = document.documentElement.clientWidth;
    if (document.documentElement.scrollWidth <= width) return [];
    // Only what really pushes the page: a row that scrolls inside itself is fine.
    const clipped = (e: Element) => {
      for (let p = e.parentElement; p && p !== document.body; p = p.parentElement)
        if (getComputedStyle(p).overflowX !== 'visible') return true;
      return false;
    };
    return [...document.querySelectorAll('body *')]
      .filter((e) => e.getBoundingClientRect().right > width + 0.5 && !clipped(e))
      .map((e) => `${e.tagName}.${e.className} "${e.textContent?.slice(0, 40)}"`);
  });
  expect(wide, `${where} must not scroll sideways`).toEqual([]);
}

const stamp = Date.now();
const admin = (): SupabaseClient =>
  createClient(url!, serviceKey!, {
    db: { schema: 'business' },
    auth: { persistSession: false },
  });

for (const size of SIZES) {
  test.afterAll(() => removeTestData(admin(), `-${size.name}-${stamp}@example.com`));

  test(`a contractor runs the business on a ${size.name}`, async ({ browser }) => {
    test.setTimeout(150_000);
    const email = `e2e-contractor-${size.name}-${stamp}@example.com`;
    const made = await admin().auth.admin.createUser({
      email,
      password: PASSWORD,
      email_confirm: true,
    });
    expect(made.error).toBeNull();
    const named = await admin()
      .schema('public')
      .from('profiles')
      .update({ display_name: 'Lakshmi Owner' })
      .eq('id', made.data.user!.id);
    expect(named.error).toBeNull();

    const context = await browser.newContext({
      viewport: { width: size.width, height: size.height },
      hasTouch: size.name !== 'computer',
    });
    // The development server's own badge sits on the first tab of the phone menu; users never get it.
    await context.addInitScript(() =>
      document.addEventListener('DOMContentLoaded', () => {
        const style = document.createElement('style');
        style.textContent = 'nextjs-portal { display: none }';
        document.head.append(style);
      }),
    );
    const page = await context.newPage();
    const menu = (name: string) =>
      page
        .getByRole('navigation', { name: 'Main' })
        .getByRole('link', { name, exact: true })
        .filter({ visible: true });
    let groupId = '';
    const rows = async (table: string) => {
      const { data, error } = await admin().from(table).select('*').eq('group_id', groupId);
      expect(error).toBeNull();
      return (data ?? []) as Array<Record<string, any>>;
    };

    await test.step('sign in and create the business', async () => {
      await page.goto('/');
      await page.getByPlaceholder('you@email.com').fill(email);
      await page.getByPlaceholder('Password').fill(PASSWORD);
      await page.getByRole('button', { name: /^sign in$/i }).click();
      await expect(page.getByPlaceholder('Password')).toHaveCount(0);
      await page.goto('/companies/new');
      await page.getByLabel('Business name').fill('Sri Balaji Builders');
      await page.getByRole('button', { name: 'Create business' }).click();
      await page.waitForURL(/\/c\/[0-9a-f-]{36}/);
      groupId = page.url().match(/\/c\/([0-9a-f-]{36})/)![1]!;
      await expect(page.getByRole('heading', { name: 'Set up your business' })).toBeVisible();
      await fits(page, 'Home');
    });

    await test.step('add two workers who do not have the app', async () => {
      await page.getByRole('link', { name: /Add your people/ }).click();
      const form = page.getByRole('form', { name: 'Add a person' });
      for (const [name, phone, wage] of [
        ['Ravi Mason', '98765 43210', '900'],
        ['Suresh Helper', '', '800'],
      ] as const) {
        await form.getByLabel('Name').fill(name);
        await form.getByLabel(/^Phone/).fill(phone);
        await form.getByLabel(/^Daily wage/).fill(wage);
        await form.getByRole('button', { name: 'Add person' }).click();
        await expect(form.getByRole('status')).toHaveText(`${name} added.`);
      }
      const people = (await rows('group_members')).filter((m) => m.ghost_name);
      expect(
        people
          .map((m) => [m.ghost_name, m.invite_phone ?? null, Number(m.daily_rate_minor)])
          .sort(),
      ).toEqual([
        ['Ravi Mason', '+919876543210', 90000],
        ['Suresh Helper', null, 80000],
      ]);

      // The same phone number is the same person, whatever name is typed.
      await form.getByLabel('Name').fill('Ravi Again');
      await form.getByLabel(/^Phone/).fill('9876543210');
      await form.getByRole('button', { name: 'Add person' }).click();
      await expect(form.getByRole('status')).toContainText('already on the team');
      expect((await rows('group_members')).filter((m) => m.ghost_name)).toHaveLength(2);
      await fits(page, 'Team');
    });

    await test.step('add a site', async () => {
      await page.goto(`/c/${groupId}`);
      await page.getByRole('link', { name: /Add a site/ }).click();
      await page.getByLabel('Site name').fill('Anna Nagar house');
      await page.getByRole('button', { name: 'Add a site' }).click();
      await expect(page.getByText('Anna Nagar house').first()).toBeVisible();
      await fits(page, 'Sites');
    });

    await test.step('mark attendance', async () => {
      await page.goto(`/c/${groupId}/team?seg=attendance`);
      const person = (name: string) => page.locator('.card > div').filter({ hasText: name });
      await person('Ravi Mason').getByRole('button', { name: 'Present', exact: true }).click();
      await person('Suresh Helper')
        .getByRole('button', { name: /^Mark\.\.\.$/ })
        .click();
      await person('Suresh Helper').getByRole('button', { name: 'Half day', exact: true }).click();
      await person('Suresh Helper').getByRole('button', { name: 'Save', exact: true }).click();
      await expect
        .poll(async () => (await rows('company_attendance')).map((m) => m.status).sort())
        .toEqual(['half', 'present']);
      await fits(page, 'Attendance');
    });

    await test.step('pay the week from attendance', async () => {
      await page.goto(`/c/${groupId}/wages`);
      await expect(page.getByText(/Total wages:/)).toContainText(inr(1300));
      await fits(page, 'Wages');
      await page.getByRole('button', { name: /^record payment$/i }).click();
      await expect(page.getByText('Wages recorded')).toBeVisible();
      const paid = (await rows('company_entries')).filter((e) => e.entry_kind === 'wage_payment');
      expect(paid.map((e) => Number(e.amount)).sort((a, b) => a - b)).toEqual([40000, 90000]);
    });

    await test.step('buy cement on credit and pay part', async () => {
      await page.goto(`/c/${groupId}/vendors/new`);
      await page.getByLabel('Name *').fill('Murugan Traders');
      await page.getByRole('button', { name: 'Save Vendor' }).click();
      await expect.poll(async () => (await rows('company_vendors')).length).toBe(1);
      const vendorId = (await rows('company_vendors'))[0]!.id as string;
      await page.goto(`/c/${groupId}/vendors/${vendorId}`);
      await page.getByRole('button', { name: 'Add bill' }).click();
      await page.getByLabel('Amount', { exact: true }).fill('12000');
      await page.getByRole('button', { name: 'Add bill' }).last().click();
      await expect(page.getByText(inr(12000)).first()).toBeVisible();
      await page.getByRole('link', { name: 'Record payment' }).click();
      await page.getByLabel('Amount', { exact: true }).fill('5000');
      await page.getByRole('button', { name: 'Cash', exact: true }).click();
      await page.getByRole('button', { name: 'Record payment', exact: true }).click();
      await page.waitForURL(/\/receipt\//);
      await page.goto(`/c/${groupId}/vendors/${vendorId}`);
      await expect(page.getByText(inr(7000)).first()).toBeVisible();
      await fits(page, 'Vendor');
    });

    let billUrl = '';
    await test.step('estimate with GST, accepted, then billed', async () => {
      await page.goto(`/c/${groupId}/bills/new`);
      await page.getByLabel(/^customer name/i).fill('Anitha Raman');
      await page.getByLabel(/^description 1/i).fill('Compound wall, per metre');
      await page.getByLabel(/^qty$/i).fill('10');
      await page.getByLabel(/^rate$/i).fill('4500');
      await page.getByRole('button', { name: 'Add tax' }).click();
      await page.getByRole('group', { name: 'Tax' }).getByRole('textbox').first().fill('GST');
      await page.getByLabel('Tax rate, percent').fill('18');
      await expect(page.getByText(/^Total:/)).toContainText(inr(53100));
      await fits(page, 'Estimate form');
      await page.getByRole('button', { name: /^save$/i }).click();
      await page.waitForURL(/\/bills\/[0-9a-f-]{36}$/);
      const estimateUrl = page.url();
      await page.getByRole('button', { name: 'Mark as sent' }).click();
      await page.getByRole('button', { name: 'Convert to bill' }).click();
      await page.waitForURL(
        (u) => /\/bills\/[0-9a-f-]{36}$/.test(u.href) && u.href !== estimateUrl,
      );
      billUrl = page.url();
      const bill = (await rows('company_documents')).find((d) => d.doc_type === 'bill')!;
      expect([Number(bill.tax_minor), Number(bill.total_minor)]).toEqual([810000, 5310000]);
    });

    await test.step('the client pays in two parts', async () => {
      const row = (label: string) => page.locator('.row', { hasText: label });
      await page.getByRole('button', { name: 'Record payment' }).click();
      await page
        .getByLabel(/amount/i)
        .first()
        .fill('20000');
      await page.getByRole('button', { name: 'Record payment' }).last().click();
      await expect(row('Balance due')).toContainText(inr(33100));
      await page.getByRole('button', { name: 'Record payment' }).click();
      await page.getByRole('button', { name: 'Record payment' }).last().click();
      await expect(row('Payments received')).toContainText(inr(53100));
      await fits(page, 'Bill');
    });

    await test.step('Home and a reload show the same business', async () => {
      await menu('Home').click();
      await expect(page).toHaveURL(new RegExp(`/c/${groupId}$`));
      await page.reload();
      await expect(page.getByText(inr(7000)).first()).toBeVisible();
      // Activity names the client; a word the sentence was not given would show as "{client}".
      await expect(page.getByText(/created bill .* for Anitha Raman/)).toBeVisible();
      await expect(page.getByText(/\{\w+\}/)).toHaveCount(0);
      await fits(page, 'Home');
      await page.goto(billUrl);
      await expect(page.getByText(/GST/).first()).toBeVisible();
    });
    await context.close();
  });
}
