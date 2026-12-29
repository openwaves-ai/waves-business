import { describe, expect, it } from 'vitest';

import { homeTasks } from '../src';

const task = (id: string, memberId: string) => ({ id, memberId });
const tasks = [task('own', 'owner'), task('ravi', 'ravi'), task('asha', 'asha')];
const ids = (list: readonly { id: string }[]) => list.map((x) => x.id);

describe('homeTasks', () => {
  it("counts the owner's own task, though an owner is not in their own assign list", () => {
    expect(ids(homeTasks(tasks, [{ id: 'ravi' }], 'owner'))).toEqual(['own', 'ravi']);
  });
  it('counts a task once when the viewer is in the assign list too, as a manager is', () => {
    expect(ids(homeTasks(tasks, [{ id: 'ravi' }, { id: 'owner' }], 'owner'))).toEqual([
      'own',
      'ravi',
    ]);
  });
  it('leaves out people the viewer does not assign to, and widens nothing without a viewer', () => {
    const assignees = [{ id: 'ravi' }];
    expect(ids(homeTasks(tasks, assignees, null))).toEqual(['ravi']);
    homeTasks(tasks, assignees, 'owner');
    expect(assignees).toEqual([{ id: 'ravi' }]);
  });
});
