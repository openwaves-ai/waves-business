/**
 * Storage for a local stack that has no R2: the real `business-r2-sign` function from a Waves
 * checkout, run by Deno, with an in-memory bucket behind it. Permission checks, the storage cap
 * and the ledger rows are the function's own; only the bytes never leave this process.
 *
 *   WAVES_FUNCTIONS=<waves>/supabase/functions PORT=4079 \
 *   SUPABASE_URL=… SUPABASE_ANON_KEY=… SUPABASE_SERVICE_ROLE_KEY=… \
 *   deno run --no-config --no-lock --node-modules-dir=none -A e2e/support/r2-standin.mjs
 *
 * Then set E2E_R2_SIGN_URL=http://127.0.0.1:4079 for business-journey-live.spec.ts.
 */
const HOST = 'local-standin.r2.cloudflarestorage.com';
Deno.env.set('R2_ACCOUNT_ID', 'local-standin');
Deno.env.set('R2_BUCKET', 'local');
Deno.env.set('R2_ACCESS_KEY_ID', 'local');
Deno.env.set('R2_SECRET_ACCESS_KEY', 'local');

/** @type {Map<string, { body: Uint8Array, type: string }>} */
const objects = new Map();

async function bucket(request) {
  const key = new URL(request.url).pathname;
  if (request.method === 'PUT') {
    objects.set(key, {
      body: new Uint8Array(await request.arrayBuffer()),
      type: request.headers.get('content-type') ?? 'application/octet-stream',
    });
    return new Response(null, { status: 200 });
  }
  if (request.method === 'DELETE') {
    objects.delete(key);
    return new Response(null, { status: 204 });
  }
  const found = objects.get(key);
  if (!found) return new Response(null, { status: 404 });
  return new Response(request.method === 'HEAD' ? null : found.body, {
    headers: { 'content-type': found.type, 'content-length': String(found.body.length) },
  });
}

const realFetch = globalThis.fetch;
globalThis.fetch = (input, init) => {
  const request = new Request(input, init);
  return new URL(request.url).hostname === HOST ? bucket(request) : realFetch(request);
};

const realServe = Deno.serve;
Deno.serve = (handler) =>
  realServe({ hostname: '127.0.0.1', port: Number(Deno.env.get('PORT') ?? 4079) }, (request) =>
    // Browser calls to the bucket's own address are sent here with the same path.
    request.headers.has('x-standin-object') ? bucket(request) : handler(request),
  );

const dir = Deno.env.get('WAVES_FUNCTIONS').replaceAll('\\', '/');
await import(`file:///${dir}/business-r2-sign/index.ts`);
