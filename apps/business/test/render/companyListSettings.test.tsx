import { describe, expect, it, vi } from 'vitest';

import { CompanyList } from '@/components/company/CompanyList';
import { html } from './render';

const env = vi.hoisted(() => ({ ids: [] as string[] }));
vi.mock('@/lib/useCompanyTab', () => ({ useViewerCompanyIds: () => env.ids }));
vi.mock('@/data/hooks', () => ({
  useGroups: () => ({ data: env.ids.map((id) => ({ id, name: 'Acme', photo_path: null })) }),
  useGroup: () => ({ members: { data: [] } }),
}));
vi.mock('@/lib/auth', () => ({ useViewerId: () => 'me' }));
vi.mock('@/lib/useSpaces', () => ({ useRememberSpace: () => () => {} }));
vi.mock('@/lib/toast', () => ({ useToast: () => ({ show: () => {} }) }));
vi.mock('@/lib/navigation', () => ({ router: { push: vi.fn(), replace: vi.fn() } }));
vi.mock('@/lib/clearance', () => ({ useBottomClearance: () => 0 }));
vi.mock('@/components/GroupPhoto', () => ({ useGroupPhotoUrl: () => null }));
vi.mock('@/components/company/dashboard/art', () => ({ BUILDING_ART: { uri: 'x' } }));

describe('settings from the list of businesses', () => {
  it('can be opened with no business, and while the list still loads', () => {
    env.ids = [];
    expect(html(<CompanyList />)).toContain('aria-label="Settings"');
    expect(html(<CompanyList loading />)).toContain('aria-label="Settings"');
  });
  it('makes room for Create new once there is one', () => {
    env.ids = ['g1'];
    const page = html(<CompanyList />);
    expect(page).toContain('Create new');
    expect(page).not.toContain('aria-label="Settings"');
  });
});
