import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

import { describe, expect, it } from 'vitest';

/** Every link written in the web app must open a page that exists. */
const SRC = join(__dirname, '..', 'src');
const APP = join(SRC, 'app');

const files = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? files(join(dir, e.name)) : [join(dir, e.name)],
  );
const slashes = (path: string): string => path.replaceAll('\\', '/');

/** Page and handler paths as segment lists; `null` matches anything ("[groupId]"). */
const routes = files(APP)
  .map((f) => slashes(relative(APP, f)))
  .filter((f) => /(^|\/)(page\.tsx|route\.tsx?)$/.test(f))
  .map((f) =>
    f
      .split('/')
      .slice(0, -1)
      .filter((s) => !/^\(.*\)$/.test(s))
      .map((s) => (s.startsWith('[') ? null : s)),
  );

/** `${...}` in a link stands for one unknown value. */
const HOLE = '\0';
const flat = (link: string): string =>
  link.replace(/\$\{(?:[^{}]|\{[^{}]*\})*\}/g, HOLE).split(/[?#]/)[0]!;

function opens(link: string): boolean {
  const parts = flat(link).split('/').filter(Boolean);
  return routes.some(
    (route) =>
      route.length === parts.length &&
      route.every((seg, i) => {
        const part = parts[i]!;
        if (seg === null || seg === part) return true;
        const ends = part.split(HOLE);
        return ends.length > 1 && seg.startsWith(ends[0]!) && seg.endsWith(ends.at(-1)!);
      }),
  );
}

/** What a navigation call or an href is given, and any "/c/..." text. */
function links(source: string): string[] {
  const code = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1');
  const found = new Set<string>();
  const text = /(['"`])(\/(?!\/)(?:\$\{(?:[^{}]|\{[^{}]*\})*\}|(?!\1)[^\s\\])*)\1/g;
  const nav = /(?:router\s*\.\s*(?:push|replace|prefetch)\(|redirect\(|\bhref\s*[=:]\s*\{?)/g;
  for (const m of code.matchAll(text)) if (m[2]!.startsWith('/c/')) found.add(m[2]!);
  // A list item names its page without the business: route: 'wages'.
  for (const m of code.matchAll(/\broute: (['"`])([^'"`]+)\1/g))
    found.add(`/c/\${groupId}/${m[2]}`);
  for (const m of code.matchAll(nav)) {
    const start = m.index + m[0].length;
    const arg = code.slice(start, start + 200).split(/;\n|>|,\n/)[0]!;
    for (const t of arg.matchAll(text)) found.add(t[2]!);
  }
  return [...found].filter((l) => l !== '/c/');
}

describe('links open pages that exist', () => {
  it('knows a real page from a missing one', () => {
    expect(opens('/c/${groupId}/vendors/${v.id}/pay')).toBe(true);
    expect(opens('/c/${groupId}/no-such-page')).toBe(false);
  });

  it('no file links to a page that is not there', () => {
    const missing = files(SRC)
      .filter((f) => /\.tsx?$/.test(f))
      .flatMap((f) =>
        links(readFileSync(f, 'utf8'))
          .filter((l) => !opens(l))
          .map((l) => `${slashes(relative(SRC, f))}: ${l}`),
      );
    expect(missing).toEqual([]);
  });
});
