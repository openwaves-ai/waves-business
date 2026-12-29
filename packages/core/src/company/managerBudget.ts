import type { PoolBalance } from './phase4';

export interface ManagerBudget {
  /** What the owner gave the manager to spend, less what the manager gave back. */
  readonly budget: bigint;
  /** What went out of it: staff, vendors, business expenses and their own, less cash staff returned. */
  readonly given: bigint;
  readonly left: bigint;
}

/**
 * A manager's budget as Home shows it: given out and left always add up to it. `left` is the server's figure
 * when it has answered. It also counts people who moved to another team, whose entries this device cannot
 * read, so what was given is worked out from it and not added up again.
 */
export function managerBudget(pool: PoolBalance, left: bigint | null): ManagerBudget {
  const budget = pool.allocated + pool.adjusted - pool.returned;
  const rest = left ?? pool.balance;
  return { budget, given: budget - rest, left: rest };
}
