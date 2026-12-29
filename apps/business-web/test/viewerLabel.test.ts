import { afterEach, describe, expect, it } from 'vitest';

import { setViewerProfileId, setYouLabel, viewerLabel } from '@/lib/viewerLabel';

afterEach(() => {
  setViewerProfileId(null);
  setYouLabel('You');
});

describe('what the viewer is called to themself', () => {
  it('is only ever the signed-in person', () => {
    expect(viewerLabel(null)).toBeNull();
    expect(viewerLabel('p1')).toBeNull();
    setViewerProfileId('p1');
    setYouLabel('आप');
    expect(viewerLabel('p1')).toBe('आप');
    expect(viewerLabel('p2')).toBeNull();
  });
});
