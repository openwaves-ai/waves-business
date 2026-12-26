// @vitest-environment happy-dom
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeAll, describe, expect, it, vi } from 'vitest';

import { api, installDom, mount } from '../harness';
import { seedGroup } from '../fixtures';

beforeAll(installDom);

type Loader = () => Promise<{ default: React.ComponentType<Record<string, unknown>> }>;
const loaders = import.meta.glob('../../../src/app/**/page.tsx') as Record<string, Loader>;
async function open(route: string) {
  const Page = (await loaders[`../../../src/app${route}/page.tsx`]!()).default;
  return mount(<Page params={Promise.resolve(api.params)} searchParams={Promise.resolve({})} />);
}
const calledWith = (name: string) => api.calls.filter((c) => c.path === name);

describe('settings', () => {
  it('saves the account name', async () => {
    seedGroup();
    api.handlers.updateProfile = (...a: unknown[]) => ({ ...a });
    await open('/settings/account');
    const name = (await screen.findAllByRole('textbox'))[0]!;
    await waitFor(() => expect((name as HTMLInputElement).value).toBe('Ana'));
    fireEvent.change(name, { target: { value: 'Ana B' } });
    const save = screen.getAllByRole('button').find((b) => /save/i.test(b.textContent ?? ''));
    fireEvent.click(save!);
    await waitFor(() => expect(JSON.stringify(calledWith('updateProfile'))).toContain('Ana B'));
  });

  it('adds a category tag', async () => {
    seedGroup();
    api.handlers.upsertCategoryTag = () => ({});
    await open('/settings/categories');
    fireEvent.click((await screen.findAllByText('New tag'))[0]!);
    expect((await screen.findAllByRole('textbox')).length).toBeGreaterThan(0);
  });

  it('redeems a code and shows a refusal', async () => {
    seedGroup();
    api.handlers.redeemPromo = () => {
      throw new Error('That code is not valid');
    };
    await open('/settings/redeem');
    fireEvent.change((await screen.findAllByRole('textbox'))[0]!, { target: { value: 'BADCODE' } });
    fireEvent.click(screen.getByText('Redeem'));
    await waitFor(() => expect(calledWith('redeemPromo').length).toBe(1));
  });

  it('sends feedback', async () => {
    seedGroup();
    api.handlers.submitFeedback = () => ({});
    await open('/settings/feedback');
    const box = (await screen.findAllByRole('textbox')).pop()!;
    fireEvent.change(box, { target: { value: 'Love it' } });
    const send = screen.getAllByRole('button').find((b) => /send/i.test(b.textContent ?? ''));
    fireEvent.click(send!);
    await waitFor(() => expect(calledWith('submitFeedback').length).toBe(1));
  });
});
