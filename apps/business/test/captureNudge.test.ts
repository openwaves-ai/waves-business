/**
 * The rules that keep the phone's own reminder from becoming a nag.
 *
 * Every case here is one of the things this feature could do wrong to somebody:
 * speak about nothing, speak about work they have already done, speak the
 * moment they saved something, speak twice in an evening, or speak in a
 * language they have just switched away from. The planner is pure precisely so
 * that each of those is a two-line assertion rather than a device you have to
 * be holding at seven in the evening.
 */

import { describe, expect, it } from 'vitest';
import {
  clearCaptureNudge,
  loadCaptureNudgeEnabled,
  loadPlannedNudge,
  saveCaptureNudgeEnabled,
  savePlannedNudge,
} from '@/lib/captureNudge/settings';

describe('the stored switch', () => {
  it('is on for an account that has never touched it', async () => {
    expect(await loadCaptureNudgeEnabled('owner-never-asked')).toBe(true);
  });

  it('remembers a no, and does not read it back as an absent key', async () => {
    await saveCaptureNudgeEnabled('owner-a', false);
    expect(await loadCaptureNudgeEnabled('owner-a')).toBe(false);
    await saveCaptureNudgeEnabled('owner-a', true);
    expect(await loadCaptureNudgeEnabled('owner-a')).toBe(true);
  });

  /** A device is not always one person's. B must not inherit A's answer. */
  it('keeps one account out of another account', async () => {
    await saveCaptureNudgeEnabled('owner-shared', false);
    expect(await loadCaptureNudgeEnabled('owner-next-in')).toBe(true);
  });

  it('forgets everything on the way out', async () => {
    await saveCaptureNudgeEnabled('owner-leaving', false);
    await savePlannedNudge('owner-leaving', 1_700_000_000_000);
    await clearCaptureNudge('owner-leaving');
    expect(await loadCaptureNudgeEnabled('owner-leaving')).toBe(true);
    expect(await loadPlannedNudge('owner-leaving')).toBeNull();
  });

  it('round-trips the fire marker, and clears it on request', async () => {
    await savePlannedNudge('owner-marked', 1_700_000_000_000);
    expect(await loadPlannedNudge('owner-marked')).toBe(1_700_000_000_000);
    await savePlannedNudge('owner-marked', null);
    expect(await loadPlannedNudge('owner-marked')).toBeNull();
  });
});
