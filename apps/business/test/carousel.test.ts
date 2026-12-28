/**
 * The paged tour, in a layout that may run either way.
 *
 * The bug this is about is not visible in a screenshot of the first card: the
 * pager opens on the right one, and only the arrow lands somewhere wrong. So
 * the arithmetic is pulled out of the component and checked here, rather than
 * left to be found on a device nobody has.
 */

import { describe, expect, it } from 'vitest';

import { pageForSlide, slideForPage } from '../src/lib/carousel';

describe('paging a tour', () => {
  it('is its own inverse, so a drag and the arrow agree', () => {
    for (const rtl of [false, true]) {
      for (let index = 0; index < 3; index += 1) {
        expect(slideForPage(pageForSlide(index, 3, rtl), 3, rtl), `${rtl} ${index}`).toBe(index);
      }
    }
  });

  it('advances the card the arrow means, not the page next to it', () => {
    // Right to left, "next" moves the scroll position *backwards*. Reading the
    // page number as the card number is what made the arrow on card one jump
    // to card three.
    expect(pageForSlide(1, 3, true)).toBe(1);
    expect(pageForSlide(2, 3, true)).toBe(0);
    expect(slideForPage(0, 3, true)).toBe(2);
  });
});
