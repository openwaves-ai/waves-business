import { describe, expect, it } from 'vitest';

import { photoGateParam, photoGateStatus } from '@/lib/groupPhotoGate';

describe('photoGateStatus', () => {
  it('is loading while the RPC is in flight', () => {
    expect(photoGateStatus(undefined, true)).toBe('loading');
    expect(photoGateStatus(true, true)).toBe('loading');
    expect(photoGateStatus(false, true)).toBe('loading');
  });

  it('treats an undefined answer as loading even when not flagged loading', () => {
    // A resolved query with no data yet must not read as "locked".
    expect(photoGateStatus(undefined, false)).toBe('loading');
  });

  it('is allowed only when the answer is a definite yes', () => {
    expect(photoGateStatus(true, false)).toBe('allowed');
  });

  it('is locked when the answer is a definite no', () => {
    expect(photoGateStatus(false, false)).toBe('locked');
  });
});

describe('photoGateParam', () => {
  it('passes a group id straight through', () => {
    expect(photoGateParam('grp-1')).toBe('grp-1');
  });

  it('maps a missing group (new group) to null', () => {
    expect(photoGateParam(null)).toBeNull();
    expect(photoGateParam(undefined)).toBeNull();
  });
});
