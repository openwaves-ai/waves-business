/** What a site cost includes the vendor bills booked to it, also those of a vendor removed later. */
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const source = readFileSync('src/app/c/[groupId]/settings/page.tsx', 'utf8').replace(
  /^\s*\/\/.*$/gm,
  '',
);

it('counts vendor bills in what a site spent', () => {
  // Straight from the mirror: the vendors page list drops the bills of a removed vendor.
  expect(source).toMatch(
    /projectSpend\(\s*view\.entries,\s*materialiseWageSplits\([^)]*\),\s*materialiseVendors\([^)]*\)\s*\.lines,?\s*\)/,
  );
});

it('shows site spending to owners only: a manager cannot see every bill', () => {
  const sites = source.indexOf('<Section title={s.sites}>');
  const ownerBlock = source.lastIndexOf('{owner ? (', sites);
  expect(ownerBlock).toBeGreaterThan(0);
  // The owner block is still open where the sites begin.
  expect(source.slice(ownerBlock, sites)).not.toContain('\n          ) : null}');
});
