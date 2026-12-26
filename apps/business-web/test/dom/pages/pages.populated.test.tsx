// @vitest-environment happy-dom
import { screen, waitFor } from '@testing-library/react';
import { beforeAll, describe, expect, it } from 'vitest';

import { api, installDom, mount } from '../harness';
import { seedGroup } from '../fixtures';

beforeAll(installDom);

type Loader = () => Promise<{ default: React.ComponentType<Record<string, unknown>> }>;
const loaders = import.meta.glob('../../../src/app/**/page.tsx') as Record<string, Loader>;
const loaderFor = (route: string) => loaders[`../../../src/app${route}/page.tsx`]!;

async function open(route: string, search = '') {
  api.search = new URLSearchParams(search);
  const Page = (await loaderFor(route)()).default;
  return mount(<Page params={Promise.resolve(api.params)} searchParams={Promise.resolve({})} />);
}

/** What each page says once its data has arrived. */
const POPULATED: [route: string, ...visible: RegExp[]][] = [
  ['', /Businesses/],
  ['/companies', /Businesses/],
  ['/g/[groupId]/invite', /Invite people/, /Copy link/],
  ['/join', /Paste an invite link or code/],
  ['/settings/account', /Your account/, /ana@example.com/],
  ['/settings/categories', /Tags & categories/, /New tag/],
  ['/settings/discovery', /How people find you/],
  ['/settings/export', /Export your data/],
  ['/settings/feedback', /Send feedback/],
  ['/settings/language', /Changing this reloads the page/],
  ['/settings/licenses', /Open source/],
  ['/settings/notifications', /Waves never emails you/],
  ['/settings/paying', /How people pay you/],
  ['/settings/plan', /Nothing to buy yet/],
  ['/settings/privacy', /Your controls/],
  ['/settings/redeem', /Redeem a code/],
  ['/settings/theme', /Appearance/, /Light/, /Dark/],
  ['/developers', /Developers/],
];

describe('pages with data', () => {
  for (const [route, ...visible] of POPULATED) {
    it(route || '/', async () => {
      seedGroup();
      await open(route);
      for (const text of visible) {
        expect((await screen.findAllByText(text)).length).toBeGreaterThan(0);
      }
    });
  }
});

describe('signed out', () => {
  it('asks to sign in instead of showing the account', async () => {
    seedGroup();
    api.signedIn = false;
    await open('/companies');
    await waitFor(() => expect(document.body.textContent).not.toContain('Goa trip'));
    expect(document.body.textContent).not.toContain('ana@example.com');
    expect(screen.getAllByText(/sign in|continue with/i).length).toBeGreaterThan(0);
  });
});
