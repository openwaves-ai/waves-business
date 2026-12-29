/** Finds every call to the backend in the apps' source. Used by `backend-calls.test.ts`. */
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

import ts from 'typescript';

export type CallKind = 'table' | 'function' | 'edge' | 'realtime' | 'raw' | 'name' | 'client';

export interface BackendCall {
  kind: CallKind;
  /** The name asked for, or the source text when it is not a plain string. */
  name: string;
  literal: boolean;
  /** True when the call goes through `accountDb`, the door to the shared account. */
  account: boolean;
  where: string;
}

const SKIP = new Set(['node_modules', 'dist', '.next', 'build']);

export function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (SKIP.has(entry.name)) return [];
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    return /(?<!\.test)\.(ts|tsx|mjs|js|swift|kt|java)$/.test(entry.name) ? [path] : [];
  });
}

const WORTH_READING =
  /\.from\(|\.rpc\(|\.invoke\(|\.schema\(|waves_|createClient|postgres_changes|\/v1/;

export function scanText(text: string, where: string): BackendCall[] {
  if (!WORTH_READING.test(text)) return [];
  const calls: BackendCall[] = [];
  const at = (line: number) => `${where}:${line + 1}`;

  // Hand-written REST or function URLs skip the client, and with it the schema.
  text.split('\n').forEach((line, i) => {
    if (/^\s*(\/\/|\*|\/\*)/.test(line)) return;
    const raw = /(?:\/rest\/v1|functions\/v1)[^'"`\s]*/.exec(line);
    if (raw) calls.push({ kind: 'raw', name: raw[0], literal: true, account: false, where: at(i) });
  });
  if (!/\.(ts|tsx|mjs|js)$/.test(where)) return calls;

  const file = ts.createSourceFile(where, text, ts.ScriptTarget.Latest, true);
  const lineOf = (node: ts.Node) => at(file.getLineAndCharacterOfPosition(node.getStart()).line);

  /** A constant's value, so `const doors = accountDb(client)` and `const URL = '…'` are followed. */
  const constants = new Map<string, ts.Expression>();
  const collect = (node: ts.Node): void => {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer)
      constants.set(node.name.text, node.initializer);
    ts.forEachChild(node, collect);
  };
  collect(file);

  const isAccount = (node: ts.Expression): boolean => {
    if (ts.isIdentifier(node)) {
      const value = constants.get(node.text);
      return value !== undefined && ts.isCallExpression(value) && isAccount(value);
    }
    return ts.isCallExpression(node) && node.expression.getText() === 'accountDb';
  };

  const names = (node: ts.Expression | undefined): { name: string; literal: boolean }[] => {
    if (!node) return [{ name: '', literal: false }];
    if (ts.isStringLiteralLike(node)) return [{ name: node.text, literal: true }];
    if (ts.isConditionalExpression(node))
      return [...names(node.whenTrue), ...names(node.whenFalse)];
    return [{ name: node.getText(), literal: false }];
  };

  const visit = (node: ts.Node): void => {
    if (ts.isStringLiteralLike(node) && /^waves_[a-z0-9_]+$/.test(node.text)) {
      calls.push({
        kind: 'name',
        name: node.text,
        literal: true,
        account: false,
        where: lineOf(node),
      });
    }
    if (ts.isCallExpression(node)) {
      const callee = node.expression;
      const arg = node.arguments[0];
      if (ts.isIdentifier(callee) && callee.text === 'createClient') {
        const options = node.arguments[2]?.getText() ?? '';
        calls.push({
          kind: 'client',
          name: options,
          literal: /schema: BUSINESS_SCHEMA/.test(options),
          account: false,
          where: lineOf(node),
        });
      }
      // The apps' own one-line wrappers around a function call.
      if (
        ts.isIdentifier(callee) &&
        /^(rpc|accountRpc|authedRpc|authedAccountRpc)$/.test(callee.text)
      ) {
        for (const found of names(arg))
          calls.push({
            kind: 'function',
            ...found,
            account: /account/i.test(callee.text),
            where: lineOf(node),
          });
      }
      if (ts.isPropertyAccessExpression(callee)) {
        const on = callee.expression;
        const method = callee.name.text;
        const push = (kind: CallKind) => {
          for (const found of names(arg))
            calls.push({ kind, ...found, account: isAccount(on), where: lineOf(node) });
        };
        const isStorage = ts.isPropertyAccessExpression(on) && on.name.text === 'storage';
        if (
          method === 'from' &&
          !isStorage &&
          !/^(Array|Buffer|Uint8Array|Object)$/.test(on.getText())
        )
          push('table');
        if (method === 'rpc') push('function');
        if (method === 'invoke' && /(^|\.)functions$/.test(on.getText())) push('edge');
        if (method === 'schema') push('raw');
        if (method === 'on' && arg && names(arg)[0]!.name === 'postgres_changes') {
          const filter = node.arguments[1]?.getText() ?? '';
          calls.push({
            kind: 'realtime',
            name: filter,
            literal: /schema: BUSINESS_SCHEMA/.test(filter),
            account: false,
            where: lineOf(node),
          });
        }
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(file);
  return calls;
}

export function scanTree(root: string, dirs: string[]): BackendCall[] {
  return dirs.flatMap((dir) =>
    sourceFiles(join(root, dir)).flatMap((path) =>
      scanText(readFileSync(path, 'utf8'), relative(root, path).replaceAll('\\', '/')),
    ),
  );
}
