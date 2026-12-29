import { describe, expect, it } from 'vitest';
import { chosenName, namedPeople, roleWord } from '../src';

describe('people without a chosen name', () => {
  it('never treats the stored placeholder as a name', () => {
    expect(chosenName(' Guest ')).toBe('');
    expect(chosenName(null)).toBe('');
    expect(chosenName(' Asha ')).toBe('Asha');
  });
  it('falls back to the role, in the reader’s language', () => {
    const people = [
      { display_name: 'Guest', role: 'admin' },
      { display_name: 'Ravi', role: 'manager' },
      { display_name: 'Guest', role: 'member' },
    ];
    expect(namedPeople(people, 'en').map((p) => p.display_name)).toEqual(['Owner', 'Ravi', '']);
    expect(roleWord('manager', 'ta')).toBe('மேலாளர்');
    expect(roleWord('admin', 'xx')).toBe('Owner');
  });
});
