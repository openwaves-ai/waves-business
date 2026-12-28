import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

import { describe, expect, it } from 'vitest';

/** Every link written in the app must open a screen that exists. */
const SRC = join(__dirname, '..', 'src');
const APP = join(SRC, 'app');

const files = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? files(join(dir, e.name)) : [join(dir, e.name)],
  );
const slashes = (path: string): string => path.replaceAll('\\', '/');

/** Route patterns as segment lists; `null` matches anything ("[id]"). */
const routes = files(APP)
  .filter((f) => f.endsWith('.tsx') && !/[\\/][_+][^\\/]*$/.test(f))
  .map((f) =>
    slashes(relative(APP, f))
      .replace(/\.tsx$/, '')
      .split('/')
      .filter((s) => s !== 'index' && !/^\(.*\)$/.test(s))
      .map((s) => (s.startsWith('[') ? null : s)),
  );

/** `${...}` in a link stands for one unknown value. */
const HOLE = '\0';
function segments(link: string): string[] {
  let out = '';
  for (let i = 0; i < link.length; i += 1) {
    if (link[i] !== '$' || link[i + 1] !== '{') {
      out += link[i];
      continue;
    }
    let depth = 0;
    do {
      if (link[i] === '{') depth += 1;
      if (link[i] === '}') depth -= 1;
      i += 1;
    } while (i < link.length && !(depth === 0 && link[i - 1] === '}'));
    i -= 1;
    out += HOLE;
  }
  return out.split(/[?#]/)[0]!.split('/').filter(Boolean);
}

function opens(link: string): boolean {
  const parts = segments(link);
  return routes.some(
    (route) =>
      route.length === parts.length &&
      route.every(
        (seg, i) =>
          seg === null || seg === parts[i] || (parts[i]!.includes(HOLE) && fits(seg, parts[i]!)),
      ),
  );
}
/** "company-bill${x}" can only be a segment that starts and ends like it. */
function fits(seg: string, part: string): boolean {
  return seg.startsWith(part.split(HOLE)[0]!) && seg.endsWith(part.split(HOLE).at(-1)!);
}

const TOP = new Set(routes.map((r) => r[0]).filter((s): s is string => typeof s === 'string'));

/** Links in one source file: what a navigation call or an href is given, and any "/group/..." text. */
function links(source: string): string[] {
  const code = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1');
  const found = new Set<string>();
  const text = /(['"`])(\/(?!\/)(?:\$\{(?:[^{}]|\{[^{}]*\})*\}|(?!\1)[^\s\\])*)\1/g;
  const nav =
    /(?:router\s*\.\s*(?:push|replace|navigate|dismissTo)\(|\bhref\s*[=:]\s*\{?|pathname:|<Redirect\s+href=)/g;
  for (const m of code.matchAll(text)) {
    const link = m[2]!;
    if (link.startsWith('/group/') || link.startsWith('/settings/')) found.add(link);
  }
  for (const m of code.matchAll(nav)) {
    // The argument, not the rest of the file: up to the end of the call or the prop.
    const arg = code.slice(m.index + m[0].length, m.index + m[0].length + 300).split(/;\n|\/>/)[0]!;
    for (const t of arg.matchAll(text)) found.add(t[2]!);
  }
  // "/group/" and "/settings" on their own are prefixes some code compares with, not links.
  return [...found].filter((l) => !['/', '/group/', '/settings'].includes(l));
}

/**
 * Personal screens this app no longer has, still linked from code that `feat/business-schema-client` deletes or
 * rewrites. Empty this list once that is merged; nothing may be added to it.
 */
const LEAVING = [
  'app/group/[id]/member/[memberId].tsx',
  'app/group/[id]/members.tsx',
  'app/group/[id]/photo-viewer.tsx',
  'app/group/[id]/settings.tsx',
  'app/voice.tsx',
  'components/personal/PersonalTabHeader.tsx',
  'components/voice/VoiceAddedList.tsx',
  'lib/addSomeoneRoutes.ts',
  'lib/allActions.ts',
  'lib/assistantAnswers.ts',
  'lib/captureAssign.ts',
  'lib/householdTab.ts',
  'lib/moneyCalendar.ts',
  'lib/personalUpcoming.ts',
];

describe('links open screens that exist', () => {
  it('knows a real screen from a missing one', () => {
    expect(opens('/group/${id}/company-bills?x=1')).toBe(true);
    expect(opens('/group/${id}/member/${m.id}')).toBe(true);
    expect(opens('/group/${id}/no-such-screen')).toBe(false);
    expect(TOP.size).toBeGreaterThan(5);
  });

  it('no file links to a screen that is not there', () => {
    const missing = files(SRC)
      .filter((f) => /\.tsx?$/.test(f) && !LEAVING.includes(slashes(relative(SRC, f))))
      .flatMap((f) =>
        links(readFileSync(f, 'utf8'))
          .filter((l) => !opens(l))
          .map((l) => `${slashes(relative(SRC, f))}: ${l}`),
      );
    expect(missing).toEqual([]);
  });
});
