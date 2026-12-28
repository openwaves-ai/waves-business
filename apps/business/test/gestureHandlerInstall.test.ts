import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { beforeEach, describe, expect, it, vi } from 'vitest';

const native = vi.hoisted(() => ({ OS: 'android', get: vi.fn() }));
vi.mock('react-native', () => ({
  Platform: {
    get OS() {
      return native.OS;
    },
  },
  TurboModuleRegistry: { get: native.get },
}));

beforeEach(() => {
  vi.resetModules();
  native.get.mockClear();
});

describe('gesture-handler native module at start', () => {
  it.each(['android', 'ios'])('is loaded on %s', async (os) => {
    native.OS = os;
    await import('@/lib/gestureHandlerInstall');
    expect(native.get).toHaveBeenCalledWith('RNGestureHandlerModule');
  });

  it('is left alone on the web', async () => {
    native.OS = 'web';
    await import('@/lib/gestureHandlerInstall');
    expect(native.get).not.toHaveBeenCalled();
  });

  // Only a bare import survives inline requires; `import { x } from` would run too late.
  it('is a side-effect import of the root layout', () => {
    const layout = readFileSync(join(__dirname, '../src/app/_layout.tsx'), 'utf8');
    expect(layout).toMatch(/^import '@\/lib\/gestureHandlerInstall';$/m);
  });
});
