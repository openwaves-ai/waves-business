/**
 * Rebuilds `business-names.json` from the migrations of the Waves repo, where the schema lives.
 *   node packages/api-client/test/backend/refresh-business-names.mjs <waves repo>/packages/db/prisma/migrations
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const dir = process.argv[2];
if (!dir) throw new Error('Pass the path of the migrations folder in the Waves repo.');

const names = { tables: new Set(), functions: new Set() };
for (const folder of readdirSync(dir).sort()) {
  let sql;
  try {
    sql = readFileSync(join(dir, folder, 'migration.sql'), 'utf8');
  } catch {
    continue;
  }
  const line =
    /^(CREATE(?: OR REPLACE)?|DROP)\s+(TABLE|VIEW|FUNCTION)\s+(?:IF (?:NOT )?EXISTS\s+)?"?business"?\."?([a-z_0-9]+)/gim;
  for (const [, verb, kind, name] of sql.matchAll(line)) {
    const set = kind.toUpperCase() === 'FUNCTION' ? names.functions : names.tables;
    if (verb.toUpperCase() === 'DROP') set.delete(name);
    else set.add(name);
  }
}
if (names.tables.size === 0) throw new Error(`No business schema found in ${dir}.`);

const out = { tables: [...names.tables].sort(), functions: [...names.functions].sort() };
writeFileSync(
  new URL('./business-names.json', import.meta.url),
  `${JSON.stringify(out, null, 2)}\n`,
);
console.log(`${out.tables.length} tables, ${out.functions.length} functions`);
