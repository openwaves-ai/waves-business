import { describe, expect, it } from 'vitest';
import { parseVoiceExpenses } from '@/lib/voiceExpense';

describe('assistant currency application', () => {
  it('CU-10 reads Hinglish and lakh amounts into exact INR minor units', () => {
    // The shipping parser is the mobile one; core parseVoiceIntent does not fold "1 lakh".
    const groups: never[] = [];
    for (const [text, minor] of [
      ['dedh hazaar rupaye lunch', 150000n],
      ['sava sau rupaye lunch', 12500n],
      ['paune do sau rupaye lunch', 17500n],
      ['2.5k rupees lunch', 250000n],
      ['1 lakh rupees lunch', 10000000n],
      ['do lakh rupaye lunch', 20000000n],
    ] as const) {
      const items = parseVoiceExpenses(text, groups).items;
      expect(items, text).toHaveLength(1);
      expect(items[0]!.amountMinor, text).toBe(minor);
    }
  });
});
