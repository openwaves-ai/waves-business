/** The first things a new business does, in order, and what is typed when adding a person. */
import { parseMinorInput, type CurrencyCode } from '@waves/core';

export const FIRST_STEPS = ['people', 'site', 'client', 'estimate'] as const;
export type FirstStep = (typeof FIRST_STEPS)[number];

export const firstSteps = (done: Readonly<Record<FirstStep, boolean>>) =>
  FIRST_STEPS.map((step) => ({ step, done: done[step] }));

/** A daily wage as typed: null when left blank, 'invalid' when it is not an amount above zero. */
export function readDailyWage(text: string, currency: string): bigint | null | 'invalid' {
  const typed = text.trim();
  if (!typed) return null;
  // The parser drops a minus sign, so "-5" would be read as 5.
  if (typed.includes('-')) return 'invalid';
  try {
    const minor = parseMinorInput(typed, currency as CurrencyCode);
    return minor > 0n ? minor : 'invalid';
  } catch {
    return 'invalid';
  }
}
