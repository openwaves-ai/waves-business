/**
 * The order the dashboard's fifteen slots are handed out in.
 *
 * The property that matters is not "sorted descending" — it is that a group
 * nobody has touched cannot hold a slot in front of one somebody just spent in,
 * and that nothing shuffles when two groups are equally quiet.
 */
import { describe, expect, it } from 'vitest';

import { activityTime } from '../src/lib/groupActivityOrder';

describe('reading a timestamp', () => {
  it('parses an ISO instant', () => {
    expect(activityTime('2026-09-22T10:00:00Z')).toBe(Date.parse('2026-09-22T10:00:00Z'));
  });

  it('treats the same instant written two ways as the same instant', () => {
    // Postgres, the queue and the device do not all spell an offset the same
    // way, and these two sort in opposite orders as plain text.
    expect(activityTime('2026-09-22T10:00:00Z')).toBe(activityTime('2026-09-22T10:00:00+00:00'));
  });

  it('is nothing rather than NaN for an absent or broken value', () => {
    // NaN would make every comparison false and the resulting order arbitrary.
    expect(activityTime(null)).toBe(0);
    expect(activityTime(undefined)).toBe(0);
    expect(activityTime('')).toBe(0);
    expect(activityTime('last tuesday')).toBe(0);
  });
});
