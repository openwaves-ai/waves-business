/**
 * What the phone would really put on the wire, with the options the app gives
 * Sentry and the engine `@sentry/react-native` is built on. Only the native
 * wrapper is left out; the hooks, the request spans and the envelope are real.
 */
import { createRequire } from 'node:module';

import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({ init: vi.fn() }));
vi.mock('@sentry/react-native', () => ({ init: h.init, setUser: vi.fn(), wrap: vi.fn() }));
vi.mock('../src/lib/buildIdentity', () => ({ buildIdentity: () => ({ commit: 'abc123' }) }));

const here = createRequire(import.meta.url);
const Sentry = createRequire(here.resolve('@sentry/react-native/package.json'))('@sentry/core');

const ID = '3f2504e0-4f89-41d3-9a0c-0305e82c3301';
const TOKEN = 'k3J9xQ2mZ7pL0aBcDeFgHiJkLmNoPqRs';
const RELEASE = 'com.example.business@1.0.0+7';
const PRIVATE = [ID, TOKEN, 'Ravi', '9876543210', 'asha@example.com', '900 due'];

const sent: string[] = [];

beforeEach(async () => {
  sent.length = 0;
  vi.stubEnv('EXPO_PUBLIC_SENTRY_DSN', 'https://key@sentry.example/1');
  vi.stubGlobal('__DEV__', false);
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response('{}', { status: 200 })),
  );
  const { initObservability } = await import('../src/lib/observability');
  h.init.mockClear();
  initObservability();
  Sentry.setCurrentClient(
    new Sentry.ServerRuntimeClient({
      ...h.init.mock.calls[0]![0],
      tracesSampleRate: 1,
      release: RELEASE,
      integrations: [],
      stackParser: () => [],
      transport: () => ({
        send: async (envelope: unknown) => {
          sent.push(JSON.stringify(envelope));
          return {};
        },
        flush: async () => true,
      }),
    }),
  );
  Sentry.getClient().init();
  // The first run loads the whole of Sentry, which a busy machine takes its time over.
}, 60_000);

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const REQUESTS = [
  `https://x.supabase.co/rest/v1/company_clients?name=eq.Ravi&phone=eq.%2B919876543210&id=eq.${ID}`,
  `https://x.supabase.co/storage/v1/object/files/${ID}/Ravi wage slip.pdf`,
  `https://x.supabase.co/auth/v1/verify?email=asha@example.com&token=${TOKEN}`,
];

it('sends a timing with its routes, and nobody in it', async () => {
  const spans = {};
  Sentry.addFetchInstrumentationHandler((data: unknown) =>
    Sentry.instrumentFetchRequest(
      data,
      () => true,
      () => false,
      spans,
    ),
  );
  await Sentry.startSpan(
    {
      name: `/join/${TOKEN}`,
      op: 'navigation',
      attributes: {
        'route.name': '/c/[groupId]/team',
        'route.params.token': TOKEN,
        'deeplink.url': `wavesbusiness://join/${TOKEN}`,
      },
    },
    async () => {
      for (const url of REQUESTS) await fetch(url);
    },
  );
  await Sentry.flush();

  const wire = sent.join('\n');
  expect(sent).toHaveLength(1);
  for (const secret of PRIVATE) expect(wire, secret).not.toContain(secret);
  expect(wire).toContain('GET https://x.supabase.co/rest/v1/company_clients"');
  expect(wire).toContain('https://x.supabase.co/storage/v1/object/files/[path]');
  expect(wire).toContain('wavesbusiness://join/[id]');
  expect(wire).toContain('/c/[groupId]/team');
  expect(wire).toContain(RELEASE);
});

it('sends a crash with its trail, and nobody in it', async () => {
  Sentry.addBreadcrumb({
    category: 'touch',
    message: 'Touch event within element: Ravi, 900 due',
    data: { path: [{ name: 'Row', label: 'Ravi, 900 due' }] },
  });
  Sentry.addBreadcrumb({
    category: 'navigation',
    message: `Navigation to /join/${TOKEN}`,
    data: { from: `/c/${ID}`, to: `/join/${TOKEN}?name=Ravi` },
  });
  Sentry.addBreadcrumb({
    category: 'xhr',
    type: 'http',
    data: { method: 'GET', url: REQUESTS[0] },
  });
  Sentry.captureException(new Error(`Could not open wavesbusiness://auth?code=${ID}`));
  await Sentry.flush();

  const wire = sent.join('\n');
  for (const secret of PRIVATE) expect(wire, secret).not.toContain(secret);
  expect(wire).toContain('Navigation to /join/[id]');
  expect(wire).toContain('Could not open wavesbusiness://auth');
  expect(wire).toContain('"category":"touch"');
  // The release is how a crash finds its build and its source maps.
  expect(wire).toContain(RELEASE);
});
