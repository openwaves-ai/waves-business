// @vitest-environment happy-dom
import { createElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { micLabel, statusText, VoiceSheetBody, VoiceTop } from '@/components/voice/VoiceStage';

import { mount, type Mounted } from './covD-mount';
import { clearBody, en, tap } from './covD-F1-util';

const s = vi.hoisted(() => ({
  push: vi.fn(),
  remember: vi.fn(async (..._a: unknown[]) => undefined),
  members: [] as Record<string, unknown>[],
}));

vi.mock('@/lib/navigation', () => ({ router: { push: s.push } }));
vi.mock('@/lib/auth', () => ({
  useViewerId: () => 'v1',
  useAuth: () => ({ profile: { id: 'v1' }, session: null, isGuest: false }),
}));
vi.mock('@/data/blocked', () => ({
  useBlockedUsers: () => ({ blockedIds: new Set(), isBlocked: () => false }),
}));
vi.mock('@/data/hooks', () => ({ useGroup: () => ({ members: { data: s.members } }) }));
vi.mock('@/components/OverflowMenu', () => ({
  OverflowMenu: (p: { visible: boolean; items: { label: string; onPress: () => void }[] }) =>
    p.visible
      ? createElement(
          'div',
          null,
          p.items.map((i) =>
            createElement('button', { key: i.label, onClick: i.onPress }, `menu:${i.label}`),
          ),
        )
      : null,
}));

let m: Mounted;
beforeEach(() => {
  s.push.mockClear();
  s.remember.mockClear();
});
afterEach(async () => {
  await m?.unmount();
  clearBody();
});

const vs = en.voiceScreen;

describe('UndoRing, VoiceFooter, VoiceStage', () => {
  it('names every status and mic mode, and draws the top and body', async () => {
    const keys = [
      'ready',
      'starting',
      'listening',
      'processing',
      'noSpeech',
      'noAmount',
      'permission',
      'error',
      'expenseReady',
      'check',
      'saving',
      'saved',
    ] as const;
    for (const k of keys) expect(statusText(en, k).length).toBeGreaterThan(0);
    for (const mode of ['start', 'stop', 'busy', 'retry'] as const)
      expect(micLabel(en, mode).length).toBeGreaterThan(0);
    const onMic = vi.fn();
    m = await mount(
      <>
        <VoiceTop
          status="listening"
          micMode="stop"
          onMicPress={onMic}
          reduceMotion
          level={{ value: 0.3 } as never}
          compact
        />
        <VoiceSheetBody transcript="coffee 40" final tinted>
          <span>child</span>
        </VoiceSheetBody>
      </>,
    );
    expect(m.text()).toContain(vs.headline);
    expect(m.text()).toContain('coffee 40');
    await tap(vs.micStop);
    expect(onMic).toHaveBeenCalled();
  });
});
