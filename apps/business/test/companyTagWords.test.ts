/** Ready-made tags are drawn in the reader's language, and that wording never reaches a write. */
import { MutationKind } from '@waves/core';
import { beforeEach, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
  tags: [] as unknown[],
  industry: 'construction' as string | null,
  language: 'hi',
  queue: [] as unknown[],
  mutate: vi.fn(),
}));
vi.mock('react', () => ({
  useMemo: (f: () => unknown) => f(),
  useState: (v: unknown) => [typeof v === 'function' ? (v as () => unknown)() : v, vi.fn()],
}));
vi.mock('@/data/hooks', () => ({
  useGroup: () => ({ group: { data: { company_tags: h.tags, company_industry: h.industry } } }),
}));
vi.mock('@/i18n', () => ({ useStrings: () => ({ language: h.language }) }));
vi.mock('@/sync', () => ({ useSync: () => ({ queue: h.queue, mutate: h.mutate }) }));

const { useCompanyTags } = await import('../src/data/companyTags');
const useRead = () => useCompanyTags('g', { entries: [], me: { id: 'me' } } as never);

beforeEach(() => {
  h.mutate.mockReset();
  h.queue = [];
  h.industry = 'construction';
  h.language = 'hi';
  h.tags = [
    { key: 'cement', label: 'Cement', unit: 'bag' },
    { key: 'sand', label: 'River sand' },
    { key: 'mason', label: 'Mason', addedBy: 'somebody' },
  ];
});

it('shows a ready-made tag in Hindi and leaves a renamed or typed one', () => {
  const tags = useRead();
  expect(tags.label('cement')).toBe('सीमेंट');
  expect(tags.showUnit('bag')).toBe('बोरी');
  expect(tags.label('sand')).toBe('River sand');
  expect(tags.label('mason')).toBe('Mason');
});

it('finds a tag by the name on the screen instead of adding it twice', () => {
  expect(useRead().add('सीमेंट')).toBe('cement');
  expect(useRead().add('cement')).toBe('cement');
  expect(h.mutate).not.toHaveBeenCalled();
});

it('writes the stored names back when the list is saved', () => {
  const tags = useRead();
  tags.addPack('construction');
  const [kind, , payload] = h.mutate.mock.calls[0]!;
  expect(kind).toBe(MutationKind.CompanyTagsSet);
  const saved = (payload as { tags: { key: string; label: string }[] }).tags;
  expect(saved.find((x) => x.key === 'cement')?.label).toBe('Cement');
  expect(saved.find((x) => x.key === 'bricks')?.label).toBe('Bricks');
});

it('keeps a tag somebody typed as typed while it waits to be sent', () => {
  h.tags = [];
  h.queue = [
    {
      seq: 1,
      groupId: 'g',
      kind: MutationKind.CompanyTagAdd,
      payload: { key: 'cement', label: 'Cement' },
    },
  ];
  expect(useRead().label('cement')).toBe('Cement');
});

it('saves the built-in tags in English whatever language the admin reads', () => {
  h.tags = [];
  h.industry = null;
  const tags = useRead();
  expect(tags.label('fuel')).toBe('ईंधन');
  expect(tags.label('materials')).toBe('सामग्री');
  tags.setTags(tags.all, null);
  const saved = (h.mutate.mock.calls[0]![2] as { tags: { key: string; label: string }[] }).tags;
  expect(saved.find((x) => x.key === 'fuel')?.label).toBe('Fuel');
  expect(saved.find((x) => x.key === 'materials')?.label).toBe('Materials');
  expect(saved.every((x) => /^[ -~]+$/.test(x.label))).toBe(true);
});

it('shows a list saved in Hindi in the language of the reader, and does not rewrite it', () => {
  h.language = 'ta';
  h.tags = [
    { key: 'fuel', label: 'ईंधन' },
    { key: 'food', label: 'खाना', addedBy: 'somebody' },
    { key: 'rent', label: 'दुकान का किराया' },
  ];
  const tags = useRead();
  expect(tags.label('fuel')).toBe('எரிபொருள்');
  expect(tags.label('food')).toBe('खाना');
  expect(tags.label('rent')).toBe('दुकान का किराया');
  expect(h.mutate).not.toHaveBeenCalled();
  tags.setTags(tags.all, null);
  const saved = (h.mutate.mock.calls[0]![2] as { tags: unknown[] }).tags;
  expect(saved.slice(0, 3)).toEqual(h.tags);
});
