import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { moneyText } from '../src/lib/moneyText';

const FSI = '\u2068';
const PDI = '\u2069';

describe('moneyText', () => {
  it('keeps an amount in its own order inside an Arabic sentence', () => {
    const text = moneyText(58300n, 'INR', 'ar');
    expect(text.startsWith(FSI)).toBe(true);
    expect(text.endsWith(PDI)).toBe(true);
    expect(text).toContain('583.00');
  });

  it('adds nothing in the left-to-right languages', () => {
    for (const locale of ['en-IN', 'hi-IN', 'ta-IN'])
      expect(moneyText(58300n, 'INR', locale)).toBe('₹583.00');
  });

  it('is what the company screens use, so no sentence there takes a bare amount', () => {
    const root = join(process.cwd(), 'src');
    const bare = ['components/company', 'components/claim', 'app/group/[id]']
      .flatMap((dir) =>
        readdirSync(join(root, dir), { recursive: true }).map((f) => join(root, dir, String(f))),
      )
      .filter(
        (f) => f.endsWith('.tsx') && /(?<![\w.])format\(\s*money\(/.test(readFileSync(f, 'utf8')),
      );
    expect(bare).toEqual([]);
  });
});
