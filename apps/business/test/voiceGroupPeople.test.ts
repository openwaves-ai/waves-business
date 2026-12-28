/**
 * "Create a group … with Joseph": a person the reader already knows is added as themselves, two
 * who fit ask, an unknown name is a placeholder, and lowercase known names still match.
 */

import { describe, expect, it } from 'vitest';
import { detectCreateGroup, parseVoiceExpenses } from '@/lib/voiceExpense';

describe('lowercase names after "with"', () => {
  const known = ['Ravi Kumar', 'Priya'];
  it('known people match in lowercase', () => {
    expect(detectCreateGroup('create group goa trip with ravi and priya', known)?.members).toEqual([
      'ravi',
      'priya',
    ]);
    expect(
      parseVoiceExpenses('create group goa trip with ravi and priya', [], { knownPeople: known })
        .group,
    ).toMatchObject({ kind: 'create', name: 'goa trip', members: ['ravi', 'priya'] });
  });
  it('unknown lowercase words stay part of the name', () => {
    expect(detectCreateGroup('create group Friends with benefits', known)?.members).toBeUndefined();
    expect(detectCreateGroup('create group goa trip with ravi and priya')?.members).toBeUndefined();
  });
  it('unknown but capitalised names still count', () => {
    expect(detectCreateGroup('create group goa trip with Arjun', known)?.members).toEqual([
      'Arjun',
    ]);
  });
});
