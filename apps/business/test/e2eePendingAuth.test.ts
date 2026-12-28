import { describe, expect, it } from 'vitest';
import { e2ee } from '@waves/core';

describe('E2EE buffered operation authorization', () => {
  it('rejects an incoming reserved internal id', async () => {
    const result = e2ee.validateOp({ op: 'del', id: '__meta:pending', hlc: '1:0:A' });
    expect(result).toMatchObject({ ok: false });
  });
});
