import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import { LANGUAGES, stringsFor } from '@/i18n';

/** The privacy page describes Waves Business as the code is, in every language. */
describe.each(LANGUAGES)('privacy page wording (%s)', (language) => {
  const p = stringsFor(language).privacy;

  it('names this product, not only the Waves app', () => {
    expect(p.intro).toContain('Waves Business');
    expect(p.servicesBody).toContain('Waves Business');
  });

  it.each(['Supabase', 'Cloudflare R2', 'Sentry', 'Resend', 'Google', 'Apple'])(
    'names %s among the services',
    (service) => expect(p.servicesBody).toContain(service),
  );

  it('says the export leaves some records out', () => {
    // The server's export has no attendance, clients, bills, tasks or files.
    const left = { en: 'Attendance', hi: 'हाज़िरी', ta: 'வருகை', ar: 'الحضور' }[language];
    expect(p.choicesBody).toContain(left);
  });
});

it('the browser records no session replay, as the page says', () => {
  const file = fileURLToPath(new URL('../src/instrumentation-client.ts', import.meta.url));
  expect(readFileSync(file, 'utf8')).not.toMatch(/replayIntegration|replaysSessionSampleRate/);
});
