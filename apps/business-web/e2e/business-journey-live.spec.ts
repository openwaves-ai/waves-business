import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';

import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import {
  test,
  expect as baseExpect,
  type Browser,
  type BrowserContext,
  type Page,
} from '@playwright/test';

/**
 * One business from sign-up to deletion, through the screens only, against a real local Supabase
 * stack: owner in one browser, an employee who joins by the invite in another. After each money
 * step the screen is compared with the database, which is only ever read here.
 *
 * Needs E2E_SUPABASE_URL, E2E_SUPABASE_ANON_KEY and E2E_DB_CONTAINER (the stack's Postgres
 * container); without them the file is skipped. E2E_R2_SIGN_URL may name a stand-in for the
 * storage signer when the stack has no R2; without it the upload step is skipped.
 * Accounts are `webtest-…@example.com` and are deleted by the last steps.
 */
const url = process.env.E2E_SUPABASE_URL;
const anonKey = process.env.E2E_SUPABASE_ANON_KEY;
const container = process.env.E2E_DB_CONTAINER;
const signer = process.env.E2E_R2_SIGN_URL;
const PASSWORD = process.env.E2E_PASSWORD ?? `W-${randomBytes(18).toString('base64url')}`;

test.skip(
  !(url && anonKey && container),
  'needs a local stack: E2E_SUPABASE_URL, E2E_SUPABASE_ANON_KEY and E2E_DB_CONTAINER',
);

const expect = baseExpect.configure({ timeout: 20_000 });

/** Rows from the stack's database, in a transaction that cannot write. */
function rows<T = Record<string, any>>(query: string): T[] {
  const out = execFileSync(
    'docker',
    [
      'exec',
      '-e',
      'PGOPTIONS=-c default_transaction_read_only=on',
      container!,
      'psql',
      '-U',
      'postgres',
      '-At',
      '-c',
      `select coalesce(json_agg(t),'[]') from (${query}) t`,
    ],
    { encoding: 'utf8' },
  );
  return JSON.parse(out) as T[];
}

/** An amount in minor units as the app writes it in English, never a prefix of a longer number. */
const inr = (minor: number) => {
  const whole = Math.floor(minor / 100).toLocaleString('en-IN');
  const paise = String(minor % 100).padStart(2, '0');
  return new RegExp(`₹\\s?${whole}${paise === '00' ? '(\\.00)?' : `\\.${paise}`}(?![\\d,])`);
};

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);

for (const view of [
  { name: 'desktop', width: 1280, height: 900 },
  { name: 'phone', width: 390, height: 844 },
])
  test.describe.serial(`a whole business on a ${view.name} (${view.width}px)`, () => {
    test.setTimeout(180_000);
    const stamp = `${view.name}-${Date.now()}`;
    const BIZ = `webtest-biz-${stamp}`;
    const owner = { email: `webtest-owner-${stamp}@example.com`, name: 'Webtest Owner' };
    const staff = { email: `webtest-staff-${stamp}@example.com`, name: 'Webtest Staff' };
    let ownerCtx: BrowserContext;
    let staffCtx: BrowserContext;
    let page: Page;
    let staffPage: Page;
    let api: SupabaseClient;
    let group = '';
    let staffMember = '';
    /** Refused requests and script errors nobody asked for. */
    let trouble: string[] = [];

    async function browserFor(browser: Browser, who: string, locale = 'en-IN') {
      const context = await browser.newContext({
        locale,
        viewport: { width: view.width, height: view.height },
      });
      watch(context, who);
      return context;
    }
    function watch(context: BrowserContext, who: string) {
      context.on('response', (r) => {
        if (r.status() >= 400)
          trouble.push(
            `${who}: ${r.status()} ${r.request().method()} ${new URL(r.url()).pathname}`,
          );
      });
      context.on('weberror', (e) => trouble.push(`${who}: ${e.error().message}`));
      context.on('dialog', (d) => void d.accept());
    }

    /** Open a page, wait for it to finish loading, and check it does not scroll sideways. */
    async function open(p: Page, path: string) {
      await p.goto(path);
      await expect(p.locator('main')).not.toHaveText(/^\s*(Loading…|جارٍ التحميل…)?\s*$/);
      await expect(p.locator('main').getByText('Loading…')).toHaveCount(0);
      const over = await p.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      baseExpect.soft(over, `${path} scrolls sideways`).toBeLessThanOrEqual(1);
    }
    const biz = (path = '') => `/c/${group}${path}`;

    async function signUp(p: Page, who: { email: string; name: string }) {
      await p.getByPlaceholder('you@email.com').fill(who.email);
      await p.getByPlaceholder('Password').fill(PASSWORD);
      await p.getByRole('button', { name: 'Create account' }).click();
      await p.getByRole('textbox', { name: 'What is your name?' }).fill(who.name);
      await p.getByRole('button', { name: 'Save', exact: true }).click();
      await expect(p.getByRole('dialog', { name: 'What is your name?' })).toHaveCount(0);
    }

    test.beforeAll(async ({ browser }) => {
      ownerCtx = await browserFor(browser, 'owner');
      staffCtx = await browserFor(browser, 'staff');
      page = await ownerCtx.newPage();
      staffPage = await staffCtx.newPage();
      if (signer)
        for (const context of [ownerCtx, staffCtx]) {
          await context.route('**/functions/v1/business-r2-sign', (route) =>
            route.continue({ url: signer }),
          );
          await context.route('https://*.r2.cloudflarestorage.com/**', async (route) => {
            const request = route.request();
            const { pathname } = new URL(request.url());
            const cors = {
              'access-control-allow-origin': '*',
              'access-control-allow-headers': '*',
            };
            if (request.method() === 'OPTIONS')
              return route.fulfill({ status: 204, headers: cors });
            const answer = await fetch(`${signer}${pathname}`, {
              method: request.method(),
              headers: {
                'x-standin-object': '1',
                'content-type': request.headers()['content-type'] ?? '',
              },
              body:
                request.method() === 'PUT' ? new Uint8Array(request.postDataBuffer()!) : undefined,
            });
            return route.fulfill({
              status: answer.status,
              headers: { ...cors, 'content-type': answer.headers.get('content-type') ?? '' },
              body: Buffer.from(await answer.arrayBuffer()),
            });
          });
        }
    });
    test.afterAll(async () => {
      await Promise.allSettled([ownerCtx?.close(), staffCtx?.close()]);
    });
    test.beforeEach(() => {
      trouble = [];
    });
    test.afterEach(() => {
      baseExpect.soft(trouble, 'requests refused or scripts failed').toEqual([]);
    });

    test('the owner signs up and creates a business', async () => {
      await page.goto('/');
      await page.getByRole('button', { name: 'New here? Create an account' }).click();
      await signUp(page, owner);
      await open(page, '/companies/new');
      await page.getByLabel('Business name').fill(BIZ);
      await page.getByRole('button', { name: 'Create business' }).click();
      await page.waitForURL(/\/c\/[0-9a-f-]{36}/);
      group = page.url().match(/\/c\/([0-9a-f-]{36})/)![1]!;
      await expect(page.getByRole('heading', { name: BIZ })).toBeVisible();
      expect(rows(`select name, type from business.groups where id='${group}'`)).toEqual([
        { name: BIZ, type: 'company' },
      ]);
    });

    test('staff are added by name, and one joins with the invite link', async () => {
      await open(page, biz('/team?seg=people'));
      const form = page.getByRole('form', { name: 'Add a person' });
      await form.getByLabel('Name').fill('Webtest Mason');
      await form.getByLabel(/^Daily wage/).fill('900.50');
      await form.getByRole('button', { name: 'Add person' }).click();
      await expect(form.getByRole('status')).toHaveText('Webtest Mason added.');

      await open(page, `/g/${group}/invite`);
      const link = await page.getByText(/\/join#[0-9a-f]+$/).innerText();
      await staffPage.goto(link);
      await expect(staffPage.getByRole('heading', { name: new RegExp(BIZ) })).toBeVisible();
      await staffPage.getByRole('button', { name: 'Sign up to join' }).click();
      await signUp(staffPage, staff);
      await staffPage.waitForURL(new RegExp(`/c/${group}`));
      const people = rows(
        `select id, ghost_name, role, daily_rate_minor::int rate, joined_via from business.group_members
         where group_id='${group}' order by created_at`,
      );
      expect(people.map((p) => [p.ghost_name, p.role, p.rate])).toEqual([
        [null, 'admin', null],
        ['Webtest Mason', 'member', 90050],
        [null, 'member', null],
      ]);
      expect(people[2]!.joined_via).toBe('invite_link');
      staffMember = people[2]!.id;

      api = createClient(url!, anonKey!, {
        db: { schema: 'business' },
        auth: { persistSession: false },
      });
      const signed = await api.auth.signInWithPassword({ email: staff.email, password: PASSWORD });
      expect(signed.error).toBeNull();
    });

    test('a client is added', async () => {
      await open(page, biz('/clients/new'));
      await page.getByLabel('Name *').fill('Webtest Client');
      await page.getByLabel('Phone', { exact: true }).fill('9876543210');
      await page.getByLabel('Expected value').fill('25000');
      await page.getByRole('button', { name: 'Save inquiry' }).click();
      await expect
        .poll(() =>
          rows(`select name, phone from business.company_clients where group_id='${group}'`),
        )
        .toEqual([{ name: 'Webtest Client', phone: '9876543210' }]);
      await open(page, biz('/clients'));
      await expect(page.getByText('Webtest Client').first()).toBeVisible();
    });

    test('an estimate with GST becomes a bill, is part paid, then paid', async () => {
      const doc = (type: string) =>
        rows(
          `select id, total_minor::bigint total, tax_minor::bigint tax, discount_minor::bigint discount,
             paid_minor::bigint paid, status from business.company_documents
           where group_id='${group}' and doc_type='${type}' and deleted_at is null`,
        );
      await open(page, biz('/bills/new?type=estimate'));
      await page.getByLabel(/^customer name/i).fill('Webtest Client');
      await page.getByLabel(/^description 1/i).fill('Floor tiles');
      await page.getByLabel(/^qty$/i).fill('2.5');
      await page.getByLabel(/^rate$/i).fill('1234.55');
      await page.getByLabel(/^discount/i).fill('86.40');
      await page.getByRole('button', { name: 'Add tax' }).click();
      await page.getByLabel('Tax rate, percent').fill('18');
      // 2.5 x 1234.55 = 3086.375, up to 3086.38; less 86.40 = 2999.98; 18% = 539.9964, 540.00.
      await expect(page.getByText(/^Total:/)).toHaveText(inr(353998));
      await page.getByRole('button', { name: /^save$/i }).click();
      await page.waitForURL(/\/bills\/[0-9a-f-]{36}$/);
      expect(doc('estimate')).toMatchObject([{ total: 353998, tax: 54000, discount: 8640 }]);

      await page.getByRole('button', { name: 'Mark as sent' }).click();
      await page.getByRole('button', { name: 'Convert to bill' }).click();
      await expect.poll(() => doc('bill').length).toBe(1);
      const [bill] = doc('bill');
      expect(bill).toMatchObject({ total: 353998, tax: 54000, discount: 8640, paid: 0 });
      await open(page, biz(`/bills/${bill!.id}`));
      const row = (label: string) => page.locator('.row', { hasText: label });
      await expect(row('Balance due')).toContainText(inr(353998));

      await page.getByRole('button', { name: 'Record payment' }).click();
      await page
        .getByLabel('Amount received')
        .or(page.getByLabel(/^Amount/))
        .first()
        .fill('1000.55');
      await page.getByRole('button', { name: 'Record payment' }).last().click();
      await expect(row('Balance due')).toContainText(inr(253943));
      expect(doc('bill')).toMatchObject([{ paid: 100055, status: 'part_paid' }]);

      await page.getByRole('button', { name: 'Record payment' }).click();
      await page.getByRole('button', { name: 'Record payment' }).last().click();
      await expect(row('Balance due')).toContainText(inr(0));
      expect(doc('bill')).toMatchObject([{ paid: 353998, status: 'paid' }]);
    });

    test('a vendor bill is part paid', async () => {
      await open(page, biz('/vendors/new'));
      await page.getByLabel('Name *').fill('Webtest Traders');
      await page.getByRole('button', { name: 'Save Vendor' }).click();
      await page.waitForURL(/\/vendors\/[0-9a-f-]{36}$/);
      const vendor = page.url();
      await page.getByRole('button', { name: 'Add bill' }).click();
      await page.getByLabel('Amount', { exact: true }).fill('12000.75');
      await page.getByRole('button', { name: 'Add bill' }).last().click();
      await expect(page.getByText(inr(1200075)).first()).toBeVisible();
      await page.getByRole('link', { name: 'Record payment' }).click();
      await page.getByLabel('Amount', { exact: true }).fill('5000.25');
      await page.getByRole('button', { name: 'Cash', exact: true }).click();
      await page.getByRole('button', { name: 'Record payment', exact: true }).click();
      await page.waitForURL(/\/receipt\//);
      await open(page, new URL(vendor).pathname);
      await expect(page.getByText(inr(700050)).first()).toBeVisible();
      expect(
        rows(`select kind, amount::bigint, status from business.company_vendor_entries
              where group_id='${group}' order by created_at`),
      ).toEqual([
        { kind: 'bill', amount: 1200075, status: 'approved' },
        { kind: 'payment', amount: 500025, status: 'approved' },
      ]);
    });

    test('a site gets a budget, attendance is marked and wages are paid', async () => {
      await open(page, biz('/budgets'));
      await page.getByLabel('Site name').fill('Webtest Site');
      await page.getByLabel('Budget (optional)').fill('50000');
      await page.getByRole('button', { name: 'Add a site' }).click();
      await expect(page.getByText('Webtest Site').first()).toBeVisible();
      await expect
        .poll(() =>
          rows(`select p.name, b.budget_minor::bigint budget from business.company_projects p
                left join business.company_project_budgets b on b.project_id=p.id
                where p.group_id='${group}'`),
        )
        .toEqual([{ name: 'Webtest Site', budget: 5000000 }]);

      await open(page, biz('/team?seg=attendance'));
      // The row is the smallest block with this name and its own Present button.
      await page
        .locator('div')
        .filter({ hasText: 'Webtest Mason' })
        .filter({ has: page.getByRole('button', { name: 'Present', exact: true }) })
        .last()
        .getByRole('button', { name: 'Present', exact: true })
        .click();
      await expect
        .poll(() =>
          rows(`select status from business.company_attendance where group_id='${group}'`),
        )
        .toEqual([{ status: 'present' }]);

      await open(page, biz('/wages'));
      await expect(page.getByText(/Total wages:/)).toContainText(inr(90050));
      await page.getByRole('button', { name: /^record payment$/i }).click();
      await expect(page.getByText('Wages recorded')).toBeVisible();
      expect(
        rows(`select e.amount::bigint, e.gross_minor::bigint gross, e.wage_run_id is not null run
              from business.company_entries e
              where e.group_id='${group}' and e.entry_kind='wage_payment'`),
      ).toEqual([{ amount: 90050, gross: 90050, run: true }]);
    });

    test('an employee claims, the owner approves and pays it back', async () => {
      await open(page, biz('/settings'));
      await page.getByRole('checkbox', { name: /^Require approval/ }).click();
      const approvals = `select company_approvals_enabled a from business.groups where id='${group}'`;
      await expect.poll(() => rows(approvals)).toEqual([{ a: true }]);

      await open(staffPage, biz('/entry/new'));
      await staffPage.getByLabel(/^Amount/).fill('1200.40');
      await staffPage.getByLabel('Note').fill('Webtest diesel');
      await staffPage.getByRole('button', { name: /^save$/i }).click();
      await expect(staffPage.getByText(/^✓/)).toBeVisible();
      const claim = () =>
        rows(`select amount::bigint, status, member_id from business.company_entries
              where group_id='${group}' and entry_kind='expense'`);
      expect(claim()).toEqual([{ amount: 120040, status: 'submitted', member_id: staffMember }]);

      await open(page, biz('/pending'));
      await page.getByRole('button', { name: /^approve(:|$)/i }).click();
      await expect.poll(() => claim()[0]!.status).toBe('approved');
      await open(page, biz('/payments'));
      await expect(page.getByText(/^Total\s*₹/)).toContainText(inr(120040));
      await page.getByRole('button', { name: 'Mark as reimbursed' }).click();
      await expect.poll(() => claim()[0]!.status).toBe('reimbursed');
      expect(
        rows(`select amount::bigint, member_id from business.company_entries
              where group_id='${group}' and entry_kind='reimbursement'`),
      ).toEqual([{ amount: 120040, member_id: staffMember }]);

      await open(staffPage, biz(`/statement/${staffMember}`));
      await expect(staffPage.getByText('All settled').first()).toBeVisible();
      await expect(staffPage.getByText(inr(120040)).first()).toBeVisible();
    });

    test('both people were notified', async () => {
      const told = (email: string) =>
        rows(`select n.kind from business.notifications n join auth.users u on u.id=n.profile_id
              where n.group_id='${group}' and u.email='${email}'`).map((n) => n.kind);
      expect(told(owner.email)).toContain('company_claim_submitted');
      expect(told(staff.email)).toEqual(
        expect.arrayContaining(['company_claim_approved', 'company_claim_reimbursed']),
      );
    });

    test('an employee sees only their own records', async () => {
      for (const path of ['payments', 'pending', 'wages', 'storage']) {
        await open(staffPage, biz(`/${path}`));
        await expect(
          staffPage.getByText('Only owners and managers can see this.'),
          path,
        ).toBeVisible();
      }
      for (const path of [
        '',
        '/bills',
        '/clients',
        '/vendors',
        '/budgets',
        '/activity',
        '/files',
      ]) {
        await open(staffPage, biz(path));
        for (const secret of ['Webtest Client', 'Webtest Traders', 'Floor tiles'])
          await expect(staffPage.getByText(secret), `${path} shows ${secret}`).toHaveCount(0);
      }
      const mine = await api.from('company_entries').select('member_id');
      expect(mine.error).toBeNull();
      expect(new Set(mine.data!.map((e) => e.member_id))).toEqual(new Set([staffMember]));
      for (const table of [
        'company_documents',
        'company_clients',
        'company_vendors',
        'company_vendor_entries',
        'company_wage_runs',
        'company_project_budgets',
      ]) {
        const seen = await api.from(table).select('*');
        expect(seen.error?.code ?? seen.data, table).toEqual(seen.error ? '42501' : []);
      }
    });

    test('a file is uploaded and only shown to those it is for', async () => {
      test.skip(!signer, 'no storage on this stack: set E2E_R2_SIGN_URL to a stand-in signer');
      await open(page, biz('/files'));
      await page.locator('input[type=file]').setInputFiles({
        name: 'webtest-plan.png',
        mimeType: 'image/png',
        buffer: PNG,
      });
      await page
        .getByRole('button', { name: /^(save|upload)$/i })
        .last()
        .click();
      await expect(page.getByText('webtest-plan').first()).toBeVisible();
      expect(
        rows(`select name, size_bytes::int size, mime from business.company_files
              where group_id='${group}'`),
      ).toMatchObject([{ size: PNG.length, mime: 'image/png' }]);
    });

    test('the export has the same money as the database', async () => {
      await open(page, biz('/export'));
      await page.getByRole('radio', { name: 'CSV' }).check();
      await page.getByRole('radio', { name: 'All time' }).check();
      const wait = page.waitForEvent('download');
      await page
        .getByRole('button', { name: /csv|download|export/i })
        .last()
        .click();
      const csv = readFileSync(await (await wait).path(), 'utf8');
      for (const e of rows(
        `select amount::bigint from business.company_entries where group_id='${group}'`,
      ))
        expect(csv).toContain(`"${e.amount / 100}"`);
    });

    if (view.name === 'desktop')
      test('every page works in Arabic, right to left', async ({ browser }) => {
        const context = await browser.newContext({
          locale: 'ar-IN',
          viewport: { width: 390, height: 844 },
          storageState: await ownerCtx.storageState(),
        });
        watch(context, 'arabic');
        const ar = await context.newPage();
        for (const path of [
          '',
          '/team?seg=people',
          '/team?seg=attendance',
          '/clients',
          '/bills',
          '/payments',
          '/wages',
          '/vendors',
          '/budgets',
          '/files',
          '/export',
          '/activity',
          '/settings',
          '/more',
          `/statement/${staffMember}`,
        ]) {
          await open(ar, biz(path));
          await expect(ar.locator('html')).toHaveAttribute('dir', 'rtl');
          if (process.env.E2E_SHOTS)
            await ar.screenshot({
              path: `${process.env.E2E_SHOTS}/ar${path.replace(/\W+/g, '-').slice(0, 22)}.png`,
              fullPage: true,
            });
        }
        await context.close();
      });

    test('a removed member loses access', async () => {
      await open(page, biz(`/statement/${staffMember}`));
      // Somebody with entries is not deleted from the books: they are marked as no longer employed.
      await expect(page.getByRole('button', { name: 'Remove employee' })).toBeDisabled();
      await page.getByRole('button', { name: 'Mark as not employed' }).click();
      await page.getByLabel('Why are they leaving?').selectOption('Resigned');
      await page.getByRole('button', { name: 'Mark as not employed' }).click();
      await expect
        .poll(() =>
          rows(
            `select left_at is not null gone from business.group_members where id='${staffMember}'`,
          ),
        )
        .toEqual([{ gone: true }]);
      await staffPage.goto(biz());
      await expect(staffPage.getByRole('heading', { name: BIZ })).toHaveCount(0);
      await expect(staffPage.getByText(inr(120040))).toHaveCount(0);
      for (const table of ['groups', 'company_entries', 'group_members']) {
        const seen = await api.from(table).select('id');
        expect(seen.error, table).toBeNull();
        expect(seen.data, table).toEqual([]);
      }
    });

    test('the business is deleted, then both accounts', async () => {
      await open(page, biz('/settings'));
      await page.getByRole('button', { name: 'Delete business' }).click();
      await expect
        .poll(() =>
          rows(`select deleted_at is not null gone from business.groups where id='${group}'`),
        )
        .toEqual([{ gone: true }]);
      await page.goto('/companies');
      await expect(page.getByText('No businesses yet')).toBeVisible();

      for (const [p, who] of [
        [page, owner],
        [staffPage, staff],
      ] as const) {
        await p.goto('/settings/delete-account');
        await p.getByLabel('Type DELETE to confirm').fill('DELETE');
        await p.getByRole('button', { name: 'Delete my data' }).click();
        await expect(p.getByPlaceholder('you@email.com')).toBeVisible();
        // Signing out of an account that no longer exists is refused, and that is right.
        const signOut = trouble.findIndex((t) => t.endsWith('403 POST /auth/v1/logout'));
        if (signOut >= 0) trouble.splice(signOut, 1);
        const again = createClient(url!, anonKey!, { auth: { persistSession: false } });
        const back = await again.auth.signInWithPassword({ email: who.email, password: PASSWORD });
        expect(back.error, `${who.email} can still sign in`).not.toBeNull();
      }
    });
  });
