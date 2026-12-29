/** What a site cost includes the vendor bills booked to it, also those of a vendor removed later. */
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const source = readFileSync('src/components/company/CompanySites.tsx', 'utf8');

it('counts vendor bills in what a site spent', () => {
  // Not useCompanyVendors: that list drops the bills of a removed vendor.
  expect(source).toContain('const vendorLines = usePoolVendorLines(groupId);');
  expect(source).toContain('projectSpend(view.entries, splits, vendorLines)');
  expect(source).not.toContain('useCompanyVendors(');
});

it('shows site spending to owners only: a manager cannot see every bill', () => {
  expect(source).toContain('if (!view.isOwner || projects.length === 0) return null;');
});
