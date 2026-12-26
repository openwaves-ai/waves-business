import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (p: string): string => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

describe('the demo group is sample data, everywhere the same way', () => {
  it('Invite people explains it instead of loading forever', () => {
    const invite = read('src/app/group/[id]/invite.tsx');
    expect(invite).toMatch(/isDemoGroupId\(groupId\) \? \(\s*\/\/[^\n]*\n[^\n]*\n\s*<EmptyState/);
  });
});

describe('team list', () => {
  it('says "No employee matches" only after a search or filter', () => {
    expect(read('src/components/company/bar/CompanyPeople.tsx')).toMatch(
      /!filtersOn\s*\?\s*t\.company\.noEmployeesTitle/,
    );
  });
});
