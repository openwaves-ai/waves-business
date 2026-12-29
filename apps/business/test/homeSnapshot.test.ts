import { describe, expect, it } from 'vitest';

import { snapshotKey } from '../src/lib/homeSnapshot';

describe('home snapshot', () => {
  it('keys storage per account', () => {
    expect(snapshotKey('a')).not.toBe(snapshotKey('b'));
    expect(snapshotKey('a')).toContain('a');
  });
});
