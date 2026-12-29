import { describe, expect, it } from 'vitest';

import { markSessionError, sessionHadError } from '@/lib/reviewPrompt/session';

describe('review prompt store', () => {
  it('remembers a session error', () => {
    expect(sessionHadError()).toBe(false);
    markSessionError();
    expect(sessionHadError()).toBe(true);
  });
});
