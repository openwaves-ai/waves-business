import { expect, it } from 'vitest';
import { askCost, parseCredits, showCreditsRow } from '@/lib/adCreditsPure';

const wallet = {
  credits: 6,
  walletCap: 30,
  perAd: 6,
  costs: { voice: 1, scan: 2, export: 6, group: 6 },
  canWatch: true,
  reason: null,
  nextAt: null,
} as const;

it('parses the server wallet, rejects absent migration keys, and hides the row', () => {
  expect(parseCredits(wallet)).toEqual(wallet);
  for (const raw of [null, undefined, {}, { credits: 6 }, { error: 'missing function' }]) {
    const status = parseCredits(raw);
    expect(status).toBeNull();
    expect(showCreditsRow(false, status)).toBe(false);
  }
});

it('shows the row to every Free person, even one the server would not offer an ad', () => {
  expect(showCreditsRow(true, wallet)).toBe(false);
  expect(showCreditsRow(false, wallet)).toBe(true);
  // Credits come from packs here, so "not eligible for ads" with an empty wallet still counts.
  expect(
    showCreditsRow(false, { ...wallet, credits: 0, canWatch: false, reason: 'ineligible' }),
  ).toBe(true);
});

it('prices an advanced answer at one credit when the server does not say', () => {
  expect(askCost(null)).toBe(1);
  expect(askCost({ ...wallet, costs: { ...wallet.costs, ask: 3 } })).toBe(3);
});
