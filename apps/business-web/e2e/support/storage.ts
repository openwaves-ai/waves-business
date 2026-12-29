import type { BrowserContext } from '@playwright/test';

/** Sends a browser's storage traffic to the stand-in (`r2-standin.mjs`) at `signer`. */
export async function sendToStandIn(context: BrowserContext, signer: string): Promise<void> {
  await context.route('**/functions/v1/business-r2-sign', (route) =>
    route.continue({ url: signer }),
  );
  await context.route('https://*.r2.cloudflarestorage.com/**', async (route) => {
    const request = route.request();
    const { pathname } = new URL(request.url());
    const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    const answer = await fetch(`${signer}${pathname}`, {
      method: request.method(),
      headers: {
        'x-standin-object': '1',
        'content-type': request.headers()['content-type'] ?? '',
      },
      body: request.method() === 'PUT' ? new Uint8Array(request.postDataBuffer()!) : undefined,
    });
    return route.fulfill({
      status: answer.status,
      headers: { ...cors, 'content-type': answer.headers.get('content-type') ?? '' },
      body: Buffer.from(await answer.arrayBuffer()),
    });
  });
}
