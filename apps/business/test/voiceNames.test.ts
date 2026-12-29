import { describe, expect, it } from 'vitest';

import { parseVoiceExpenses } from '../src/lib/voiceExpense';
const MEMBERS = [
  { id: 'm-ravindra', name: 'Ravindra Reddy' },
  { id: 'm-pradeep', name: 'Pradeep' },
  { id: 'm-renny', name: 'Renny' },
  { id: 'm-me', name: 'Madan', isMe: true },
];

describe('the recogniser’s other hypotheses', () => {
  it('reach the intent through the expense parser', () => {
    const result = parseVoiceExpenses('8000 for a room', [], {
      members: MEMBERS,
      alternatives: ['eight thousand for renny'],
    });
    const person = result.intent?.participants?.[0];
    expect(person).toMatchObject({ status: 'suggested', alternativeOnly: true });
    expect(person?.candidates?.[0]?.id).toBe('m-renny');
  });

  it('change nothing when there are none', () => {
    const plain = parseVoiceExpenses('renny paid 500', [], { members: MEMBERS });
    const withNone = parseVoiceExpenses('renny paid 500', [], {
      members: MEMBERS,
      alternatives: [],
    });
    expect(withNone.intent?.payer).toEqual(plain.intent?.payer);
  });
});
