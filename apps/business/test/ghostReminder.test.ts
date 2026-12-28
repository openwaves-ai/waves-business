import { describe, expect, it } from 'vitest';

import { phoneDigits, whatsappAppUrl } from '../src/lib/ghostReminder';

describe('phoneDigits', () => {
  it('keeps only the digits of an E.164 number', () => {
    expect(phoneDigits('+91 98765-43210')).toBe('919876543210');
    expect(phoneDigits('(044) 1234')).toBe('0441234');
    expect(phoneDigits(null)).toBe('');
    expect(phoneDigits(undefined)).toBe('');
  });
});

describe('urls', () => {
  it('encodes characters that would break the query', () => {
    expect(whatsappAppUrl('+1', 'a&text=b #c')).toBe(
      'whatsapp://send?phone=1&text=a%26text%3Db%20%23c',
    );
  });
});
