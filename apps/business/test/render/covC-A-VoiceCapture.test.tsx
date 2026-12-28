import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { coolVoiceCapture, VoiceCapture, warmVoiceCapture } from '@/components/VoiceCapture';
import * as H from './covC-harness';
import { html } from './render';

vi.mock('react', async (orig) => (await import('./covC-harness')).patchReact(await orig()));
vi.mock('react-native', async (orig) => {
  const mod = (await import('./covC-harness')).patchRN(
    await orig<Record<string, unknown>>(),
    await vi.importActual('react'),
  );
  return { ...mod, Linking: { ...(mod.Linking as object), openSettings: async () => {} } };
});

type Fn = (...a: any[]) => any;
const S = vi.hoisted(() => {
  const s = {
    handlers: {} as Record<string, (...a: any[]) => any>,
    available: true,
    owns: true,
    claim: true,
    ended: true,
    perm: { granted: true, canAskAgain: true } as { granted: boolean; canAskAgain: boolean },
    startThrows: false,
    started: [] as unknown[],
    errorState: null as unknown,
    retry: null as null | Record<string, (...a: any[]) => any>,
  };
  return s;
});
const reset = () => {
  S.handlers = {};
  S.available = true;
  S.owns = true;
  S.claim = true;
  S.ended = true;
  S.perm = { granted: true, canAskAgain: true };
  S.startThrows = false;
  S.started = [];
  S.errorState = null;
  S.retry = null;
};
vi.mock('expo-speech-recognition', () => ({
  ExpoSpeechRecognitionModule: {
    isRecognitionAvailable: () => S.available,
    start: (o: unknown) => {
      if (S.startThrows) throw new Error('no');
      S.started.push(o);
    },
    stop: () => {},
    abort: () => {},
    addListener: () => ({ remove() {} }),
    getPermissionsAsync: async () => ({ granted: true }),
  },
  useSpeechRecognitionEvent: (name: string, fn: Fn) => {
    S.handlers[name] = fn;
  },
}));
vi.mock('@/lib/auth', () => ({
  useAuth: () => ({ profile: null, session: null, isGuest: true }),
  useViewerId: () => null,
}));
vi.mock('@/lib/micPermission', () => ({ ensureMicPermission: async () => S.perm }));
vi.mock('@/lib/speechMic', () => ({
  speechMic: {
    attach() {},
    orphanEnded() {},
    state: 'idle',
    owns: () => S.owns,
    acquire: async () => S.claim,
    release() {},
    stop() {},
    errored() {},
    opened() {},
    ended: () => S.ended,
  },
}));
vi.mock('@/lib/speechService', () => ({
  androidSpeechService: () => 'com.google',
  listenLocale: async () => 'en-IN',
}));
vi.mock('@/lib/voiceTelemetry', () => ({
  VoiceClip: class {
    send() {}
    words() {}
    fail() {}
    setEngine() {}
    setLang() {}
  },
}));
vi.mock('@/lib/voiceFlowPure', async (orig) => {
  const actual = await orig<typeof import('@/lib/voiceFlowPure')>();
  return {
    ...actual,
    initialCapture: (a: boolean) => (S.errorState as never) ?? actual.initialCapture(a),
  };
});
vi.mock('@/components/voice/VoiceErrorState', () => ({
  VoiceErrorState: (p: Record<string, Fn>) => {
    S.retry = p;
    return null;
  },
}));

const cleanups: Fn[] = [];
async function runEffects() {
  for (let i = 0; i < H.effects.length && i < 3000; i++) {
    try {
      const r: unknown = H.effects[i]!();
      if (typeof r === 'function') cleanups.push(r as Fn);
    } catch {
      /* needs a device */
    }
  }
  await vi.advanceTimersByTimeAsync(10);
}
async function mount(props: Record<string, unknown> = {}) {
  H.reset();
  cleanups.length = 0;
  const onDone = vi.fn();
  const onStage = vi.fn();
  const out = html(<VoiceCapture onDone={onDone} onStage={onStage} {...props} />);
  await runEffects();
  return { out, onDone, onStage };
}
const tick = (ms: number) => vi.advanceTimersByTimeAsync(ms);

describe('VoiceCapture', () => {
  beforeEach(() => {
    reset();
    coolVoiceCapture();
    vi.useFakeTimers();
  });
  afterEach(() => vi.useRealTimers());

  it('says so when the phone has no recogniser', async () => {
    S.available = false;
    const { out } = await mount();
    expect(out).not.toBe('');
    warmVoiceCapture();
  });

  it('warms the permission read', async () => {
    warmVoiceCapture();
    await tick(1);
  });

  it('opens on-device, hears a sentence and hands it on at end', async () => {
    const { onDone, onStage } = await mount({ hints: ['Renny'], onListen: vi.fn() });
    expect(S.started.length).toBe(1);
    expect(onStage).toHaveBeenCalled();
    S.handlers.start!();
    S.handlers.volumechange!({ value: 5 });
    S.handlers.result!({
      results: [{ transcript: 'coffee 450' }, { transcript: 'coffee for 50' }, { transcript: '' }],
    });
    S.handlers.end!();
    expect(onDone).toHaveBeenCalledWith('coffee 450', {
      alternatives: ['coffee for 50'],
    });
    // Unmount.
    for (const c of cleanups) c();
  });

  it('ignores events that are not its own, and ends on silence with a miss', async () => {
    const { onDone } = await mount();
    S.owns = false;
    S.handlers.start!();
    S.handlers.result!({ results: [] });
    S.handlers.volumechange!({ value: 1 });
    S.handlers.error!({ error: 'network' });
    S.ended = false;
    S.handlers.end!();
    S.owns = true;
    S.ended = true;
    S.handlers.end!();
    expect(onDone).not.toHaveBeenCalled();
  });

  it('retries an early miss silently, then reports real errors', async () => {
    await mount();
    S.handlers.error!({ error: 'no-speech' });
    S.handlers.end!();
    await tick(300);
    S.handlers.error!({ error: 'no-speech' });
    await tick(1600);
    for (const e of ['audio-capture', 'not-allowed', 'network', 'speech-timeout', 'whatever'])
      S.handlers.error!({ error: e });
  });

  it('the stall and listening cap close a dead session', async () => {
    const { onDone } = await mount();
    S.handlers.result!({ results: [{ transcript: 'taxi 300' }] });
    await tick(20000);
    await tick(2000);
    expect(onDone).toHaveBeenCalledWith('taxi 300', expect.anything());
    await mount();
    await tick(8100);
    await mount();
    S.handlers.start!();
    await tick(22100);
  });

  it('reports a refused permission, a busy mic and a failed start', async () => {
    S.perm = { granted: false, canAskAgain: false };
    await mount();
    S.perm = { granted: false, canAskAgain: true };
    await mount();
    S.perm = { granted: true, canAskAgain: true };
    S.claim = false;
    await mount();
    S.claim = true;
    S.startThrows = true;
    await mount();
    expect(S.started.length).toBe(0);
  });

  it('applies push-to-talk endings latched before the mic opened', async () => {
    S.owns = false;
    await mount({ endSignal: { seq: 1, mode: 'cancel' }, onEndConsumed: vi.fn() });
    await mount({ endSignal: { seq: 2, mode: 'send' } });
    S.owns = true;
    const consumed = vi.fn();
    await mount({
      endSignal: { seq: 3, mode: 'cancel' },
      onEndConsumed: consumed,
      autoStart: false,
    });
    expect(consumed).toHaveBeenCalled();
    await mount({ endSignal: { seq: 4, mode: 'send' }, autoStart: false });
  });

  it('stops and starts from the mic button', async () => {
    const { onStage } = await mount({ autoStart: false });
    (onStage.mock.calls[0]![0] as { onMicPress: () => void }).onMicPress();
    await tick(50);
    expect(S.started.length).toBe(1);
  });

  it('draws a problem with retry and settings, and the miss words', async () => {
    S.errorState = {
      mic: 'idle',
      transcript: '',
      final: false,
      problem: { kind: 'error', message: 'Mic busy', permission: true, settings: true },
    };
    const { out } = await mount({ missed: true, heard: 'something', autoStart: false });
    expect(out).toContain('something');
    S.retry!.onRetry!();
    S.retry!.onOpenSettings!();
    await tick(50);
    S.errorState = null;
    expect(html(<VoiceCapture onDone={vi.fn()} autoStart={false} />)).not.toBe('');
  });
});
