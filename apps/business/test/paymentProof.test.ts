import { describe, expect, it } from 'vitest';

import { phoneDigits, reminderUrls } from '@/lib/paymentProof';

describe('the message to someone not on Waves', () => {
  it('strips a phone to digits and builds the WhatsApp doors in order', () => {
    expect(phoneDigits('+91 98765-43210')).toBe('919876543210');
    expect(phoneDigits(null)).toBe('');
    const urls = reminderUrls('+91 98765 43210', 'hi & bye');
    expect(urls).toEqual([
      'whatsapp://send?phone=919876543210&text=hi%20%26%20bye',
      'https://wa.me/919876543210?text=hi%20%26%20bye',
    ]);
  });

  it('has no WhatsApp door without a phone, so the caller shares instead', () => {
    expect(reminderUrls(null, 'x')).toEqual([]);
    expect(reminderUrls('', 'x')).toEqual([]);
  });
});
