/**
 * Receipt markup is read back from a database column a determined client could
 * have written by hand, so the parser is the trust boundary: it clamps, caps
 * and drops, and never throws.
 */

import { describe, expect, it } from 'vitest';

import { containRect } from '../src/lib/annotations';

describe('containRect', () => {
  it('letterboxes a wide image top and bottom', () => {
    expect(containRect({ w: 100, h: 100 }, { w: 200, h: 100 })).toEqual({
      x: 0,
      y: 25,
      w: 100,
      h: 50,
    });
  });

  it('pillarboxes a tall image left and right', () => {
    expect(containRect({ w: 100, h: 100 }, { w: 50, h: 100 })).toEqual({
      x: 25,
      y: 0,
      w: 50,
      h: 100,
    });
  });

  it('uses the whole box until the natural size is known', () => {
    expect(containRect({ w: 80, h: 60 }, { w: 0, h: 0 })).toEqual({ x: 0, y: 0, w: 80, h: 60 });
    expect(containRect({ w: 0, h: 60 }, { w: 10, h: 10 })).toEqual({ x: 0, y: 0, w: 0, h: 60 });
  });
});
