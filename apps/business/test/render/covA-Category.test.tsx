// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';

import { buildCatalog } from '@waves/core';

import { CategoryBadge } from '@/components/Category';
import { cleanup, mount } from './covA-dom';

const tags = vi.hoisted(() => ({
  rows: [] as unknown[],
  mirror: { tables: { expenses: {} } as Record<string, Record<string, unknown>> },
}));

vi.mock('@/data/hooks', () => ({
  useCategoryCatalog: (label: (id: string) => string) => ({
    ...buildCatalog(tags.rows as never, label as never),
    loading: false,
  }),
}));
vi.mock('@/sync', () => ({ useSync: () => ({ mirror: tags.mirror }) }));

afterEach(async () => {
  await cleanup();
  tags.rows = [];
  tags.mirror = { tables: { expenses: {} } };
});

describe('Category', () => {
  it('draws a badge for built-in, custom, accented and guessed categories', async () => {
    const m = await mount(
      <>
        <CategoryBadge category="food" />
        <CategoryBadge
          category="x"
          meta={{ label: 'X', icon: 'star', tint: 'sky' as never }}
          shape="square"
        />
        <CategoryBadge category={null} accent="#3366CC" description="uber ride" />
        <CategoryBadge category="food" iconOverride="pizza" />
      </>,
    );
    const icons = Array.from(m.el.querySelectorAll('i')).map((i) => i.getAttribute('data-icon'));
    expect(icons).toContain('star');
    expect(icons).toContain('pizza');
    expect(icons.length).toBe(4);
  });
});
