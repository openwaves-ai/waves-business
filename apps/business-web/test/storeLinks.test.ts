import { describe, expect, it } from 'vitest';

import { PLAY_STORE_URL } from '../src/lib/storeLinks';

describe('store links', () => {
  it('point at this app, not at Waves', () => {
    expect(PLAY_STORE_URL).toBe('https://play.google.com/store/apps/details?id=app.waves.business');
  });
});
