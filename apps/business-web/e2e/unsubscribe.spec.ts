import { expect, test, type Page } from '@playwright/test';

/** The page behind the "stop emails" link of a mail, signed out, with the function stubbed. */
const SIG = 'a1'.repeat(32);
const ADDRESS = 'grace+work@example.com';
const LINK = `/unsubscribe?${new URLSearchParams({ address: ADDRESS, sig: SIG })}`;
const FUNCTION = '**/functions/v1/email-unsubscribe';

/** Every request the page makes, and the ones that reached the function. */
async function watch(page: Page, answer: () => number | 'offline') {
  const seen = { all: [] as { url: string; referer?: string }[], posts: [] as string[] };
  page.on('request', (r) => seen.all.push({ url: r.url(), referer: r.headers()['referer'] }));
  await page.route(FUNCTION, (route) => {
    seen.posts.push(`${route.request().method()} ${route.request().postData()}`);
    const status = answer();
    if (status === 'offline') return route.abort();
    return route.fulfill({
      status,
      headers: { 'access-control-allow-origin': '*', 'content-type': 'application/json' },
      body: '{}',
    });
  });
  return seen;
}

test('opening the link only asks; the button stops the mail', async ({ page, baseURL }) => {
  const seen = await watch(page, () => 200);
  const response = await page.goto(LINK);
  expect(response?.headers()['referrer-policy']).toBe('no-referrer');
  expect(response?.headers()['x-robots-tag']).toContain('noindex');
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
  await expect(page.getByText(/g•••@example\.com.*sign-in alerts/)).toBeVisible();
  await expect(page.getByText('grace')).toHaveCount(0);
  await page.waitForLoadState('networkidle');
  expect(seen.posts).toEqual([]);

  // By keyboard alone.
  const stop = page.getByRole('button', { name: 'Stop these emails' });
  await stop.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Emails stopped' })).toBeFocused();
  expect(seen.posts).toEqual([`POST address=grace%2Bwork%40example.com&sig=${SIG}`]);
  await expect(page.getByRole('button', { name: /stop|try again/i })).toHaveCount(0);

  // Nobody else was asked for anything, and no request says where it came from.
  const others = seen.all.filter(
    ({ url }) =>
      !url.startsWith(baseURL!) && !url.startsWith('data:') && !url.includes('/email-unsubscribe'),
  );
  expect(others).toEqual([]);
  expect(seen.all.filter((r) => r.referer)).toEqual([]);
  const kept = await page.evaluate(() =>
    JSON.stringify([{ ...localStorage }, { ...sessionStorage }, document.cookie]),
  );
  expect(kept).not.toContain('grace');
  expect(kept).not.toContain(SIG);
});

test('a lost connection can be tried again', async ({ page }) => {
  let online = false;
  const seen = await watch(page, () => (online ? 200 : 'offline'));
  await page.goto(LINK);
  await page.getByRole('button', { name: 'Stop these emails' }).click();
  await expect(page.locator('main').getByRole('alert')).toContainText('Check your connection');
  online = true;
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('heading', { name: 'Emails stopped' })).toBeVisible();
  expect(seen.posts).toHaveLength(2);
});

test('a cut or refused link says so', async ({ page }) => {
  const seen = await watch(page, () => 400);
  await page.goto('/unsubscribe?address=grace@example.com');
  await expect(page.getByRole('heading', { name: 'This link does not work' })).toBeVisible();
  await expect(page.locator('main').getByRole('button')).toHaveCount(0);
  expect(seen.posts).toEqual([]);

  await page.goto(LINK);
  await page.getByRole('button', { name: 'Stop these emails' }).click();
  await expect(page.getByRole('heading', { name: 'This link does not work' })).toBeFocused();
});

for (const [language, dir, title] of [
  ['en', 'ltr', 'Stop these emails?'],
  ['hi', 'ltr', 'ये ईमेल बंद करें?'],
  ['ta', 'ltr', 'இந்த மின்னஞ்சல்களை நிறுத்தவா?'],
  ['ar', 'rtl', 'إيقاف هذه الرسائل؟'],
] as const)
  test(`fits a phone in ${language}`, async ({ page, context, baseURL }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await context.addCookies([{ name: 'waves.lang', value: language, url: baseURL! }]);
    await watch(page, () => 200);
    await page.goto(LINK);
    await expect(page.getByRole('heading', { name: title })).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('dir', dir);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
    ).toBeLessThanOrEqual(0);
    if (process.env.E2E_SHOTS)
      await page.screenshot({ path: `${process.env.E2E_SHOTS}/unsubscribe-${language}.png` });
  });
