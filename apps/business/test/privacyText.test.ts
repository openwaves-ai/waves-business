import { describe, expect, it } from 'vitest';

import { LANGUAGES, stringsFor } from '@/i18n';

/** What the app says about the export and its hosts is what the server does, in every language. */
describe.each(LANGUAGES)('privacy and export wording (%s)', (language) => {
  const t = stringsFor(language);

  it('says the export leaves some records out', () => {
    // business-export-data has no attendance, clients, client bills, tasks or files.
    const left = { en: /attendance/i, hi: /हाज़िरी/, ta: /வருகை/, ar: /الحضور/ }[language];
    expect(t.privacy.choicesBody).toMatch(left);
    expect(t.exportForm.includedBody).toMatch(left);
  });

  it('promises neither a complete export nor servers of our own', () => {
    const all = JSON.stringify([t.privacy, t.exportForm, t.exportData, t.lock.footnoteShort]);
    expect(all).not.toMatch(
      /full fidelity|lossless|servers we control|our servers|Export everything/i,
    );
    expect(all).not.toMatch(/कुछ छूटता नहीं|बिना नुकसान|हमारे नियंत्रण|हमारे सर्वर/);
    expect(all).not.toMatch(/இழப்பில்லை|நாங்கள் நிர்வகிக்கும்|எங்கள் சேவையகங்களில்/);
    expect(all).not.toMatch(/بلا فقد|خوادم نتحكّم|خوادمنا/);
  });

  it.each(['Supabase', 'Cloudflare R2', 'Sentry', 'Resend', 'Expo', 'RevenueCat'])(
    'names %s among the services',
    (service) => expect(t.privacy.servicesBody).toContain(service),
  );
});
