import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { homeTasks } from '@waves/core';

import { bucketOverviewTasks, canChangeTask } from '../src/lib/companyWork';
import { taskFacts } from '../src/lib/overviewHome';
import type { MirrorWorkTask } from '@/data/companyWorkday';

const TODAY = '2026-12-29';
const t = (id: string, memberId: string, day: string): MirrorWorkTask => ({
  id,
  memberId,
  day,
  title: id,
  projectId: null,
  status: 'todo',
  dueTime: null,
  number: null,
  blockedReason: null,
  note: null,
});
const read = (p: string) => readFileSync(resolve(__dirname, '../src', p), 'utf8');

describe("the owner's own tasks on Home", () => {
  const own = [t('late', 'owner', '2026-12-28'), t('today', 'owner', TODAY)];
  it('are open work, so Home does not say "All clear"', () => {
    const mine = homeTasks(own, [{ id: 'ravi' }], 'owner');
    const b = bucketOverviewTasks(mine, TODAY);
    expect([b.overdue.length, b.today.length]).toEqual([1, 1]);
    expect(taskFacts(mine, TODAY, '10:00')).toEqual(taskFacts(own, TODAY, '10:00'));
    expect(taskFacts(mine, TODAY, '10:00')).not.toEqual(taskFacts([], TODAY, '10:00'));
  });
  it('can be ticked off there, as in the Tasks list', () => {
    const who = { enabled: true, isEmployee: true, meId: 'owner', allowedPerson: () => false };
    expect(canChangeTask(own[0]!, who)).toBe(true);
  });
  it.each([
    'components/company/dashboard/OverviewHome.tsx',
    'components/company/dashboard/OverviewTaskBoard.tsx',
    'data/companyOverview.ts',
  ])('%s takes its tasks from the shared rule', (file) => {
    expect(read(file)).toMatch(/homeTasks\(\w+, access\.assignees, access\.meId\)/);
  });
});
