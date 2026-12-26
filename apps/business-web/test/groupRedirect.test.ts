import { expect, it, vi } from 'vitest';

const redirect = vi.hoisted(() => vi.fn());
vi.mock('next/navigation', () => ({ redirect }));

import GroupRedirect from '../src/app/g/[groupId]/page';

it('sends a joined or shared /g link to the business', async () => {
  await GroupRedirect({ params: Promise.resolve({ groupId: 'c1' }) });
  expect(redirect).toHaveBeenCalledWith('/c/c1');
});
