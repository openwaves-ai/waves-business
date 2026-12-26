import { afterEach, describe, expect, it, vi } from 'vitest';

import { isBlocked, isTypingTarget } from '../src/lib/shortcuts';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

describe('shortcuts guards', () => {
  it('recognises fields, not other elements', () => {
    expect(isTypingTarget({ tagName: 'INPUT' } as never)).toBe(true);
    expect(isTypingTarget({ tagName: 'DIV', isContentEditable: true } as never)).toBe(true);
    expect(isTypingTarget({ tagName: 'DIV' } as never)).toBe(false);
    expect(isTypingTarget(null)).toBe(false);
  });

  it('blocks while a dialog is open or a field has focus', () => {
    expect(isBlocked({ tagName: 'DIV' } as never, true)).toBe(true);
    expect(isBlocked({ tagName: 'TEXTAREA' } as never, false)).toBe(true);
    expect(isBlocked({ tagName: 'BODY' } as never, false)).toBe(false);
  });
});
