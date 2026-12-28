/**
 * The typed composer (MC-TY-*): what gets sent, and who reads it.
 *
 *  MC-TY-01  typed text is cleaned like a transcript and capped
 *  MC-TY-02  nothing is sendable while empty or busy
 *  MC-TY-03  typed text goes to the agent when it is on, even for a Pro person
 *            whose mic streams to the cloud
 *  MC-TY-04  typed text the phone already understands takes the fast path
 *  MC-TY-05  typed text never rides the agent when it is off, appending, or from a link
 */

import { describe, expect, it } from 'vitest';

import { MAX_TYPED_CHARS, canSendTyped, cleanTyped } from '../src/lib/assistantComposerPure';

describe('MC-TY-01 cleaning typed text', () => {
  it('trims and collapses whitespace', () => {
    expect(cleanTyped('  800   lunch \n with Anu ')).toBe('800 lunch with Anu');
  });

  it('caps at 300 characters, counting characters not units', () => {
    expect(cleanTyped('a'.repeat(500))).toHaveLength(MAX_TYPED_CHARS);
    expect(Array.from(cleanTyped('🍽'.repeat(500)) ?? '')).toHaveLength(MAX_TYPED_CHARS);
  });

  it('keeps Hindi, Tamil and Arabic text intact', () => {
    expect(cleanTyped('अनु के साथ 800 का खाना')).toBe('अनु के साथ 800 का खाना');
    expect(cleanTyped('அனுவுடன் 800')).toBe('அனுவுடன் 800');
    expect(cleanTyped('٨٠٠ غداء')).toBe('٨٠٠ غداء');
  });

  it('is null for nothing, whitespace or a non-string', () => {
    expect(cleanTyped('')).toBeNull();
    expect(cleanTyped('   \n\t ')).toBeNull();
    expect(cleanTyped(undefined)).toBeNull();
    expect(cleanTyped(null)).toBeNull();
    expect(cleanTyped(42 as never)).toBeNull();
  });
});

describe('MC-TY-02 when send is enabled', () => {
  it('needs words and an idle screen', () => {
    expect(canSendTyped('lunch 800', false)).toBe(true);
    expect(canSendTyped('lunch 800', true)).toBe(false);
    expect(canSendTyped('   ', false)).toBe(false);
    expect(canSendTyped('', false)).toBe(false);
  });
});
