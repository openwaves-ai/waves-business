import { describe, expect, it, vi } from 'vitest';
import './setup-extra-more8';

import { SpaceSwitchSheet } from '@/components/SpaceSwitcher';
import { html } from './render';

const data = vi.hoisted(() => ({ groups: [] as any[] }));
vi.mock('@/data/hooks', () => ({
  useGroups: () => ({ data: data.groups }),
  useGroupLabeller: () => () => 'Group',
  useHomeSummary: () => ({ membersFor: () => [], memberCountFor: () => 3 }),
}));
vi.mock('@/lib/auth', () => ({ useViewerId: () => 'me' }));
vi.mock('@/lib/viewerIdentity', () => ({
  useViewerIdentity: () => ({ id: 'me', name: 'Asha', isGuest: false }),
}));
vi.mock('@/lib/useCompanyTab', () => ({
  useViewerCompanyIds: () => [],
  useViewerRole: () => null,
}));
vi.mock('@/lib/useSpaces', () => ({ useRememberSpace: () => vi.fn() }));
vi.mock('@/lib/companyPending', () => ({ usePendingCount: () => 0 }));
vi.mock('@/lib/toast', () => ({ useToast: () => ({ show: vi.fn() }) }));

describe('SpaceSwitchSheet', () => {
  it('leaves out personal and family, which belong to Waves', () => {
    data.groups = [{ id: 'g1', name: 'Cabin', type: 'home' }];
    const out = html(<SpaceSwitchSheet current="c1" open onClose={() => {}} onSelect={() => {}} />);
    expect(out).not.toContain('Your own money');
    expect(out).not.toContain('Cabin');
  });
});
