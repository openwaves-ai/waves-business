import { describe, expect, it } from 'vitest';

import { isTabletWindow, PAGE_MAX_WIDTH, pageMaxWidth } from '@/lib/tabletLayout';

describe('tablet layout', () => {
  it('is decided by the window, so a phone on its side or half a split screen stays a phone', () => {
    expect(isTabletWindow(800, 1280)).toBe(true);
    expect(isTabletWindow(1280, 800)).toBe(true);
    expect(isTabletWindow(932, 430)).toBe(false);
    expect(isTabletWindow(400, 1280)).toBe(false);
  });

  it('holds pages to a column, except the ones that draw edge to edge', () => {
    expect(pageMaxWidth(1280, 800, ['group', '[id]', 'company-wages'])).toBe(PAGE_MAX_WIDTH);
    expect(pageMaxWidth(1280, 800, ['group', '[id]', 'photo-viewer'])).toBeUndefined();
    expect(pageMaxWidth(1280, 800, ['welcome'])).toBeUndefined();
    expect(pageMaxWidth(412, 915, ['group', '[id]', 'company-wages'])).toBeUndefined();
  });
});
