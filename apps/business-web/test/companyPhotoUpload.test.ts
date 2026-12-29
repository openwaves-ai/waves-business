/**
 * The files signer (business-r2-sign) refuses a photo under any other name than
 * `<subject>/<attachment>/<object>.jpg`, whatever the picture is. The type itself goes along.
 */
import { beforeEach, expect, it, vi } from 'vitest';

const invoke = vi.hoisted(() => vi.fn());
const rpc = vi.hoisted(() => vi.fn());
vi.mock('@/lib/waves', () => ({ supabase: { functions: { invoke }, rpc }, waves: {} }));

import { attachEntryPhoto } from '@/lib/company/entryPhotos';
import { attachVendorPhoto } from '@/lib/company/useVendors';
import { attachTaskPhoto } from '@/lib/company/workPhotos';

const GROUP = '11111111-1111-4111-8111-111111111111';
const SUBJECT = '22222222-2222-4222-8222-222222222222';
const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
const ACCEPTED = new RegExp(`^${SUBJECT}/${UUID}/${UUID}\\.jpg$`);

beforeEach(() => {
  invoke
    .mockReset()
    .mockResolvedValue({ data: { url: 'https://bucket.example/put' }, error: null });
  rpc.mockReset().mockResolvedValue({ data: null, error: null });
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response(null, { status: 200 })),
  );
});

const PLACES = [
  ['a task', attachTaskPhoto, 'waves_attach_company_task_image'],
  ['a vendor line', attachVendorPhoto, 'waves_attach_company_vendor_entry_image'],
  ['a payment', attachEntryPhoto, 'waves_attach_company_entry_image'],
] as const;

it.each(
  PLACES.flatMap(([name, attach, call]) =>
    ['image/png', 'image/webp', 'image/jpeg'].map((type) => [name, type, attach, call] as const),
  ),
)('%s takes %s under a name the server accepts', async (_name, type, attach, call) => {
  await attach(GROUP, SUBJECT, new File(['x'], 'picture', { type }));

  const put = invoke.mock.calls.map(([, o]) => o.body).find((b) => b.action === 'put');
  expect(put.path).toMatch(ACCEPTED);
  expect(put).toMatchObject({ bucket: 'company-entry-images', subjectId: SUBJECT });
  expect(put.contentType).toBe(type);
  // The row points at the same object.
  expect(rpc).toHaveBeenCalledWith(call, expect.objectContaining({ p_storage_path: put.path }));
});
