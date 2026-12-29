import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import { thumbOffset, type Segment } from '../src/lib/thumbOffset';

/** Where React Native paints a thumb of the segment's width: `start: 0` is inside the 1dp border. */
const painted = (on: Segment, other: Segment, rtl: boolean, track: number): Segment => ({
  x: (rtl ? track - 1 - on.w : 1) + thumbOffset(on, other, rtl),
  w: on.w,
});

describe('the attendance thumb', () => {
  // 3dp of border and padding at each end; the two words are not equally wide.
  const track = 3 + 62 + 80 + 3;
  it.each([
    ['left to right', false, { x: 3, w: 62 }, { x: 65, w: 80 }],
    ['right to left', true, { x: 83, w: 62 }, { x: 3, w: 80 }],
  ] as const)('covers the chosen side, %s', (_, rtl, present, absent) => {
    expect(painted(present, absent, rtl, track)).toEqual(present);
    expect(painted(absent, present, rtl, track)).toEqual(absent);
  });

  it('starts from the side the screen starts on', () => {
    const row = readFileSync('src/components/company/work/AttendanceRow.tsx', 'utf8');
    expect(row).toMatch(/thumbOffset\([^)]*I18nManager\.isRTL\)/);
    expect(row).toMatch(/position: 'absolute',\s*start: 0/);
    expect(row).not.toMatch(/\bleft: 0/);
  });
});

it('puts the slide-to-cancel knob at the end of the line, whatever the direction', () => {
  // `left`/`right` are swapped by React Native, so choosing one by direction swaps twice.
  const knob = readFileSync('src/components/voice/SlideToCancel.tsx', 'utf8');
  expect(knob).toMatch(/position: 'absolute',\s*end: 4/);
  expect(knob).not.toMatch(/'left' : 'right'/);
});
