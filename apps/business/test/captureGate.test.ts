import { describe, expect, it } from 'vitest';

import { captureBlockAllowed } from '../src/lib/captureGate';

describe('captureBlockAllowed', () => {
  it('blocks in the store build', () => {
    expect(captureBlockAllowed('app.waves.business', false)).toBe(true);
    expect(captureBlockAllowed('app.waves.business', false)).toBe(true);
  });
  it('allows screenshots in preview and debug builds', () => {
    expect(captureBlockAllowed('app.waves.business.preview', false)).toBe(false);
    expect(captureBlockAllowed('app.waves.business.debug', false)).toBe(false);
  });
  it('allows screenshots in any development bundle', () => {
    expect(captureBlockAllowed('app.waves.business', true)).toBe(false);
  });
  it('allows screenshots in a test build (EXPO_PUBLIC_ALLOW_SCREENSHOTS=1)', () => {
    expect(captureBlockAllowed('app.waves.business', false, true)).toBe(false);
  });
  it('keeps blocking when the id is unknown', () => {
    expect(captureBlockAllowed(null, false)).toBe(true);
  });
});
