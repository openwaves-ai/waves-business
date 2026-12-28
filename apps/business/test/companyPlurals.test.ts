import { describe, expect, it } from 'vitest';

import { Language, plural, stringsFor } from '@/i18n';

/** A count of one must not read "1 days" anywhere on the company screens, in any language. */
describe('company counts', () => {
  const en = stringsFor(Language.En);
  it('says one thing in the singular', () => {
    expect(plural('en', 1, en.company.ovEscAbsent)).toBe('Attendance missed for 1 day');
    expect(plural('en', 3, en.company.ovEscAbsent)).toBe('Attendance missed for 3 days');
    expect(plural('en', 1, en.company.pendingVendorBills)).toBe('1 vendor bill to confirm');
    expect(plural('en', 1, en.companyVendors.itemsCount)).toBe('1 item');
    expect(plural('en', 1, en.calendar.anniversaryOf)).toBe('{name} · 1 year');
    expect(plural('en', 0.5, en.company.daysAt)).toBe('0.5 days x {rate}');
  });

  it('uses the right word in Tamil and the Arabic dual and few forms', () => {
    const ta = stringsFor(Language.Ta).company;
    const ar = stringsFor(Language.Ar).company;
    expect(plural('ta', 1, ta.ovEscAbsent)).not.toBe(
      plural('ta', 3, ta.ovEscAbsent).replace('3', '1'),
    );
    const forms = [1, 2, 3, 11].map((n) => plural('ar', n, ar.pendingUnpaidBills));
    expect(new Set(forms).size).toBe(4);
    expect(forms[1]).toBe('فاتورتان غير مدفوعتان');
  });
});
