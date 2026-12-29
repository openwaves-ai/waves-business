import { describe, expect, it } from 'vitest';

import {
  companyErrorText,
  contactPhoneError,
  contactPhoneValid,
  invalidDetailKeys,
  staffPhoneError,
} from '../src/index';
import { cleanDetails } from '../src/company/details';

describe('a contact phone', () => {
  it.each([
    '',
    '  ',
    '+91 98765 43210',
    '(022) 2345-6789',
    '044.2345.6789 ext 12',
    '22334455 x12',
    '22334455 #12',
    '٠٥٠ ١٢٣ ٤٥٦٧',
    '९८७६५ ४३२१०',
    '௯௮௭௬௫ ௪௩௨௧௦',
    '\u202A+91\u00A098765\u201143210\u202C',
    '100',
  ])('takes %j', (typed) => expect(contactPhoneValid(typed)).toBe(true));

  it.each(['abc', '98765abc43210', '12', '1234567890123456', '98765 ext 1234567', '9+8765', '+'])(
    'refuses %j',
    (typed) => expect(contactPhoneValid(typed)).toBe(false),
  );

  it('keeps an old bad number that did not change', () => {
    expect(contactPhoneValid('call Ravi', 'call Ravi')).toBe(true);
    expect(contactPhoneValid('call Ravi 2', 'call Ravi')).toBe(false);
  });

  it('says what to type in every language', () => {
    const said = ['en', 'hi', 'ta', 'ar'].map((l) => contactPhoneError('abc', null, l));
    expect(new Set(said).size).toBe(4);
    for (const text of said) expect(text).toContain('+91 98765 43210');
    expect(contactPhoneError('+91 98765 43210', null, 'en')).toBeNull();
    expect(companyErrorText('INVALID_PHONE: use digits', 'en')).toBe(said[0]);
  });

  it('takes no letters and no extension for a person on the team', () => {
    expect(staffPhoneError('98765 43210', 'en')).toBeNull();
    expect(staffPhoneError('98765abc43210', 'en')).not.toBeNull();
    expect(staffPhoneError('22334455 ext 12', 'en')).not.toBeNull();
    expect(staffPhoneError('22334455 #12', 'en')).not.toBeNull();
  });

  it('is the rule for the business card too', () => {
    expect(invalidDetailKeys(cleanDetails({ phone: '044 2345 6789 ext 12' }))).toEqual([]);
    expect(invalidDetailKeys(cleanDetails({ phone: 'abc' }))).toEqual(['phone']);
  });
});
