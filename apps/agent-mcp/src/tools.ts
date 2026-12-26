/**
 * Every tool the Waves Business connector offers, over whichever transport is carrying it.
 *
 * Business only: the group, expense and settlement tools belong to the Waves connector. The same
 * registrations serve the stdio entry (`index.ts`) and the HTTP one
 * (`apps/business-web/src/app/api/mcp`), where each request carries a different person's token.
 */

import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { SupabaseClient } from '@supabase/supabase-js';

import { registerCompanyTools } from './companyTools';
import { annotateTools } from './toolMeta';

const WAVES_ICON =
  'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAxMDI0IDEwMjQiIHdpZHRoPSI1MTIiIGhlaWdodD0iNTEyIj48cmVjdCB3aWR0aD0iMTAyNCIgaGVpZ2h0PSIxMDI0IiByeD0iMjI0IiBmaWxsPSIjMEE2NkMyIi8+PHBhdGggZD0iTTI2MiA0MjBDMjg1IDY0MCAzODUgNzAwIDQ1MCA1OTBDNTA1IDQ5NSA1NjUgNDgwIDYwMCA1ODBDNjQwIDY5NSA3MTUgNjUwIDc3MiA0MDAiIGZpbGw9Im5vbmUiIHN0cm9rZT0iI2ZmZiIgc3Ryb2tlLXdpZHRoPSI4OCIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIiBzdHJva2UtbGluZWpvaW49InJvdW5kIi8+PGNpcmNsZSBjeD0iNzkwIiBjeT0iMjkwIiByPSI0NiIgZmlsbD0iI2ZmZiIvPjwvc3ZnPg==';

/**
 * @param supabase a client already acting as the person on whose behalf the agent is calling,
 *   never a service-role client.
 * @param meId that person's id.
 * @param readOnly when true the write tools are never registered, so they do not appear in
 *   `tools/list` and a model is not tempted to try one.
 */
export function buildBusinessServer(
  supabase: SupabaseClient,
  meId: string,
  readOnly: boolean,
): McpServer {
  const server = new McpServer({
    name: 'waves-business-agent',
    title: 'Waves Business',
    version: '0.1.0',
    icons: [{ src: WAVES_ICON, mimeType: 'image/svg+xml', sizes: ['any'] }],
  });
  annotateTools(server);

  server.registerTool(
    'whoami',
    {
      description:
        'The identity this server is acting as. Every write is performed as this user, under the same permissions they have in the app.',
      inputSchema: {},
    },
    async () => {
      const { data } = await supabase.auth.getUser();
      const me = { userId: meId, email: data.user?.email ?? null, readOnly };
      return { content: [{ type: 'text' as const, text: JSON.stringify(me, null, 2) }] };
    },
  );

  registerCompanyTools(server, supabase, readOnly);
  return server;
}
