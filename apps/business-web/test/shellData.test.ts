import { describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/waves', () => ({ waves: {} }));

import { buildPaletteData } from '../src/lib/paletteData';

describe('buildPaletteData', () => {
  it('lists the businesses and never a Waves group', () => {
    const groups = [
      { id: 'g1', name: 'Trip', type: 'trip', cover_emoji: null },
      { id: 'c1', name: 'Asha Works', type: 'company', cover_emoji: null },
    ] as never[];
    expect(buildPaletteData({ profileId: 'me', groups, byGroup: new Map() })).toEqual({
      companies: [{ id: 'c1', name: 'Asha Works', emoji: null }],
    });
  });
});
