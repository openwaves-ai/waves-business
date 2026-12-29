import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { registerPermissionExplainer } from '@/lib/permissionFlow';
import { ensureMicPermission } from '@/lib/micPermission';

vi.mock('react-native', () => ({ Linking: { openSettings: vi.fn() } }));
vi.mock('@/lib/permissionUse', () => ({ markPermissionUse: vi.fn() }));

/** The microphone is explained in our words before the system asks, on every screen that uses it. */
describe('ensureMicPermission', () => {
  let off = () => {};
  afterEach(() => off());
  const mic = (granted = false) => ({
    getPermissionsAsync: async () => ({ granted, canAskAgain: true }),
    requestPermissionsAsync: vi.fn(async () => ({ granted: true, canAskAgain: true })),
  });

  it('explains first, then asks', async () => {
    const source = mic();
    const explain = vi.fn(async () => {
      expect(source.requestPermissionsAsync).not.toHaveBeenCalled();
      return 'continue' as const;
    });
    off = registerPermissionExplainer(explain);
    expect((await ensureMicPermission(source)).granted).toBe(true);
    expect(explain).toHaveBeenCalledWith('mic', 'explain');
  });

  it('does not reach the system prompt after "Not now", and says nothing once granted', async () => {
    const source = mic();
    const explain = vi.fn(async () => 'cancel' as const);
    off = registerPermissionExplainer(explain);
    expect((await ensureMicPermission(source)).granted).toBe(false);
    expect(source.requestPermissionsAsync).not.toHaveBeenCalled();
    await ensureMicPermission(mic(true));
    expect(explain).toHaveBeenCalledOnce();
  });

  it('the voice screen has no way around it', () => {
    const src = readFileSync(join(__dirname, '../src/components/VoiceCapture.tsx'), 'utf8');
    expect(src).toContain('ensureMicPermission(ExpoSpeechRecognitionModule)');
    expect(src).not.toContain('requestPermissionsAsync');
  });
});
