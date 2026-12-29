import { test, expect } from '@playwright/test';

import {
  EMP_PROFILE,
  EMP_MEMBER,
  GROUP,
  OWNER_PROFILE,
  change,
  employeeMirror,
  entry,
  mockBackend,
  ownerMirror,
  people,
  signInAs,
} from './support/company';

const VENDOR = 'dddddddd-0000-4000-8000-0000000000ff';

test.describe('company pages say why, and fit a phone (fixtures, no real account)', () => {
  // The dev server builds each page on its first visit.
  test.setTimeout(120_000);
  const slow = { timeout: 20_000 };

  test('an employee gets a reason, not an empty page, on the managers’ pages', async ({ page }) => {
    await signInAs(page, EMP_PROFILE);
    const rows = employeeMirror();
    const backend = await mockBackend(page, {
      changes: [],
      rpc: { waves_company_people: people },
    });
    for (const path of ['payments', 'pending', 'upcoming', 'storage', 'wages']) {
      // Every page load pulls everything again.
      backend.push(rows);
      await page.goto(`/c/${GROUP}/${path}`);
      await expect(page.getByText('Only owners and managers can see this.'), path).toBeVisible(
        slow,
      );
    }
    backend.push(rows);
    await page.goto(`/c/${GROUP}/settings`);
    await expect(page.getByRole('link', { name: 'Export' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Import' })).toHaveCount(0);
  });

  test('no payment or order form opens for a vendor that is not there', async ({ page }) => {
    await signInAs(page, OWNER_PROFILE);
    const rows = ownerMirror();
    const backend = await mockBackend(page, { changes: [], rpc: { waves_company_people: people } });
    for (const path of ['pay', 'orders/new']) {
      // Every page load pulls everything again.
      backend.push(rows);
      await page.goto(`/c/${GROUP}/vendors/${VENDOR}/${path}`);
      await expect(page.getByText('Vendor unavailable'), path).toBeVisible(slow);
      await expect(page.locator('main input[type="date"], .app-main input'), path).toHaveCount(0);
    }
  });

  test('an owner prints the statement itself, right to left in Arabic', async ({ browser }) => {
    const context = await browser.newContext({ locale: 'ar-IN' });
    const page = await context.newPage();
    // What the browser would be asked to print, from the hidden frame.
    await page.addInitScript(() => {
      window.print = () => {
        (window.top as unknown as { printed?: string }).printed =
          document.documentElement.outerHTML;
      };
    });
    await signInAs(page, OWNER_PROFILE);
    await mockBackend(page, {
      changes: [...ownerMirror(), entry({ status: 'approved', note: 'Fuel +91 90000 00001' })],
      rpc: { waves_company_people: people },
    });
    await page.goto(`/c/${GROUP}/statement/${EMP_MEMBER}`);
    await page.getByRole('button', { name: 'طباعة' }).click(slow);
    const printed = () =>
      page.evaluate(() => (window as unknown as { printed?: string }).printed ?? '');
    await expect.poll(printed).toContain('dir="rtl"');
    const html = await printed();
    expect(html).toContain('<table');
    // The page's own buttons and forms stay off the paper.
    expect(html).not.toMatch(/<(button|input|nav)/);
    await context.close();
  });

  test('tasks and calendar stay inside a phone-width page', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await signInAs(page, OWNER_PROFILE);
    const now = new Date().toISOString();
    const task = change('company_work_tasks', {
      id: '77777777-0000-4000-8000-000000000005',
      member_id: EMP_MEMBER,
      // Today where the test runs, not in UTC: a past task is not "upcoming".
      day: new Date().toLocaleDateString('en-CA'),
      title: 'Fit the switchboard on the first floor of the airport terminal',
      project_id: null,
      status: 'todo',
      blocked_reason: null,
      note: null,
      seq: 1,
      version: 1,
      deleted_at: null,
      created_at: now,
      updated_at: now,
    });
    const rows = [...ownerMirror(), task];
    const backend = await mockBackend(page, {
      changes: [],
      rpc: { waves_company_people: people },
    });
    for (const path of ['team?seg=work', 'calendar']) {
      // Every page load pulls everything again.
      backend.push(rows);
      await page.goto(`/c/${GROUP}/${path}`);
      await expect(page.getByText(/Fit the switchboard/).first()).toBeVisible(slow);
      const width = await page.evaluate(() => document.documentElement.scrollWidth);
      expect(width, path).toBeLessThanOrEqual(390);
    }
  });
});
