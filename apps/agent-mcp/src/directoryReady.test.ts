/**
 * What the two assistant directories check, and what makes a stranger's assistant safe to let in:
 * titles + annotations on every tool, a per-connection limit, view-only connections.
 */

import { randomUUID } from 'node:crypto';

import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import type { BusinessClient } from './client';
import { describe, expect, it } from 'vitest';

import { checkAgentSession, refusalResponse } from './session';
import { buildBusinessServer } from './tools';

type Call = { fn: string; args: Record<string, unknown> };

function rpcRecorder(calls: Call[]): BusinessClient {
  const rows = { data: [{ default_currency: 'INR', type: 'other' }], error: null };
  const query: Record<string, unknown> = {
    then: (resolve: (v: unknown) => unknown) => resolve(rows),
    single: async () => ({ data: rows.data[0], error: null }),
    maybeSingle: async () => ({ data: rows.data[0], error: null }),
  };
  for (const m of ['select', 'eq', 'neq', 'is', 'in', 'order', 'limit']) query[m] = () => query;
  return {
    from: () => query,
    rpc: async (fn: string, args: Record<string, unknown>) => {
      calls.push({ fn, args });
      return { data: randomUUID(), error: null };
    },
  } as unknown as BusinessClient;
}

async function connect(supabase: BusinessClient, readOnly: boolean) {
  const server = buildBusinessServer(supabase, randomUUID(), readOnly);
  const [c, s] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: 'test', version: '0.0.0' });
  await Promise.all([server.connect(s), client.connect(c)]);
  return client;
}

describe('titles and annotations', () => {
  it('every tool has a title and explicit hints', async () => {
    const { tools } = await (await connect(rpcRecorder([]), false)).listTools();
    expect(tools.length).toBe(13);
    for (const t of tools) {
      expect(t.title?.trim(), `${t.name} title`).toBeTruthy();
      const a = t.annotations;
      expect(a?.title, `${t.name} annotations.title`).toBeTruthy();
      for (const hint of [
        'readOnlyHint',
        'destructiveHint',
        'idempotentHint',
        'openWorldHint',
      ] as const) {
        expect(typeof a?.[hint], `${t.name}.${hint}`).toBe('boolean');
      }
      expect(a?.openWorldHint, `${t.name} stays inside the account`).toBe(false);
      if (a?.readOnlyHint) expect(a.destructiveHint, `${t.name}`).toBe(false);
    }
  });

  it('marks overwrites destructive, and adds non-destructive', async () => {
    const { tools } = await (await connect(rpcRecorder([]), false)).listTools();
    const by = Object.fromEntries(tools.map((t) => [t.name, t.annotations!]));
    for (const n of ['set_attendance', 'set_work_task', 'upsert_client', 'save_estimate_draft']) {
      expect(by[n]!.destructiveHint).toBe(true);
    }
    expect(by.add_company_entry!.readOnlyHint).toBe(false);
    expect(by.add_company_entry!.destructiveHint).toBe(false);
  });
});

describe('view-only connection', () => {
  it('offers only read tools and refuses a write by name', async () => {
    const calls: Call[] = [];
    const client = await connect(rpcRecorder(calls), true);
    const { tools } = await client.listTools();
    expect(tools.length).toBeGreaterThan(0);
    expect(tools.every((t) => t.annotations?.readOnlyHint === true)).toBe(true);

    const result = await client
      .callTool({ name: 'upsert_client', arguments: { companyId: randomUUID(), name: 'x' } })
      .catch((e) => e);
    expect(result instanceof Error || (result as { isError?: boolean }).isError).toBeTruthy();
    expect(calls.filter((c) => c.fn === 'waves_company_client_set')).toHaveLength(0);
  });
});

describe('per-connection request limit', () => {
  const rpc = (data: unknown, error: { message: string } | null = null) =>
    ({ schema: () => ({ rpc: async () => ({ data, error }) }) }) as unknown as BusinessClient;

  it('lets a request through and carries the view-only flag', async () => {
    expect(await checkAgentSession(rpc({ allowed: true, readOnly: true, retryAfter: 0 }))).toEqual({
      ok: true,
      readOnly: true,
    });
    expect(await checkAgentSession(rpc({ allowed: true, readOnly: false }))).toEqual({
      ok: true,
      readOnly: false,
    });
  });

  it('answers a request over the limit with 429, Retry-After and a clear message', async () => {
    const session = await checkAgentSession(rpc({ allowed: false, retryAfter: 17 }));
    expect(session.ok).toBe(false);
    if (session.ok) return;
    const res = refusalResponse(session);
    expect(res.status).toBe(429);
    expect(res.headers.get('Retry-After')).toBe('17');
    const body = (await res.json()) as { error: { message: string } };
    expect(body.error.message).toContain('17 seconds');
  });

  it('fails closed when the limit cannot be checked', async () => {
    const session = await checkAgentSession(rpc(null, { message: 'down' }));
    expect(session).toMatchObject({ ok: false, status: 503 });
  });
});
