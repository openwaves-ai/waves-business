// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const refresh = vi.fn(async () => undefined);
const sync = { mirror: {}, hydrated: false, error: null as string | null, refresh };
vi.mock('@/lib/sync', () => ({ useSync: () => sync, NO_QUEUE: [] }));
vi.mock('@/lib/company/view', () => ({ useCompanyView: () => ({ ready: false }) }));
vi.mock('@/lib/waves', () => ({ supabase: {}, waves: {} }));
vi.mock('@/components/AppFrame', () => ({
  AppFrame: ({ children }: { children: (p: { query: string }) => React.ReactNode }) =>
    children({ query: '' }),
}));

const { CompanyFrame } = await import('../../../src/components/CompanyFrame');
const { StringsProvider } = await import('../../../src/i18n-context');
const { Language } = await import('../../../src/i18n');

const show = () =>
  render(
    <StringsProvider language={Language.En} locale="en-GB">
      <CompanyFrame groupId="g1">page</CompanyFrame>
    </StringsProvider>,
  );

afterEach(() => {
  cleanup();
  sync.error = null;
  refresh.mockClear();
});

describe('a business page whose first load failed', () => {
  it('offers another try instead of loading for ever', async () => {
    sync.error = 'Could not refresh.';
    show();
    expect(screen.queryByText('Loading…')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(refresh).toHaveBeenCalledTimes(1));
  });

  it('still says it is loading while nothing has failed', () => {
    show();
    expect(screen.getByText('Loading…')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
  });
});
