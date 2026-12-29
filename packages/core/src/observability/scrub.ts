/**
 * What is allowed to leave the device when something breaks.
 *
 * Crash reporting is a bargain: you learn why the app failed, and in exchange
 * a third party keeps a copy of whatever happened to be in memory at the time.
 * For most apps that is a URL and a stack trace. For Waves it is a ledger —
 * who ate with whom, how much they still owe, the phone number they were
 * invited on, and the UPI handle they pay from. None of that helps anybody fix
 * a crash, and all of it is somebody else's business.
 *
 * So nothing is trusted to be safe by default. Every event is walked before it
 * is sent: values under a key that holds *content* are replaced outright, and
 * every remaining string is passed through patterns for the things that are
 * identity wherever they turn up.
 *
 * Two things are deliberately kept:
 *
 *  - **Amounts.** "Exact shares sum to 40000 but the expense is 45000" is the
 *    entire diagnosis. A number with no name attached identifies nobody.
 *  - **UUIDs.** A group id is a pointer, not the data it points at — and
 *    without it a report cannot be matched to the row that caused it. Only
 *    somebody who already passed RLS can turn one back into a group. Not in a
 *    URL, though: there the same shape is a sign-in code or part of a trail of
 *    who opened what, so every URL is cut down to its route (`redactUrl`).
 *
 * Pure, and shared by all three runtimes (mobile, web-lite, edge) so there is
 * one policy rather than three that drift.
 */

export const REDACTED = '[redacted]';

/**
 * Keys whose value is *content*. There is no version of "the expense
 * description, but safe" — it goes, whole.
 *
 * Matched case-insensitively against both `camelCase` and `snake_case`, since
 * an event carries some fields as the app named them and some as the database
 * did.
 */
const SENSITIVE_KEYS = new Set([
  'description',
  'name',
  'displayname',
  'fullname',
  'note',
  'notes',
  'label',
  'merchant',
  'email',
  'phone',
  'invitephone',
  'msisdn',
  'vpa',
  'upi',
  'upiid',
  'token',
  'accesstoken',
  'refreshtoken',
  'apikey',
  'authorization',
  'password',
  'rawtext',
  'text',
  'body',
  'items',
  'claims',
  'query',
  'search',
  'cookies',
]);

/**
 * Subtrees that are machinery, not content, and are handed back untouched.
 *
 * A stack frame's `filename` is a bundle path and its `abs_path` is a build
 * hash — both long enough to look like a token to the pattern below, and both
 * the only reason the report is worth having. Redacting them would leave a
 * crash report that says a crash happened somewhere.
 *
 * The same goes for the platform blocks: `os.name` is "Android" and
 * `runtime.name` is "hermes", which is how you find out a crash only happens on
 * one of them. `device` is deliberately *not* here — it carries `name`, and a
 * phone is usually named after its owner.
 *
 * The id fields are passed through because Sentry's own identifiers are 32 hex
 * characters, which is exactly what an opaque token looks like. Redacting them
 * detaches an event from its trace, or from itself. `trace` itself is *not*
 * here: its subtree also carries `op`, `description` and a free-form `data`
 * map, any of which can hold an expense description, so it is walked like any
 * other object and only its identifier fields survive.
 *
 * `release` is `com.example.app@1.0.0+7`, which the email pattern takes for an
 * address; blanked, a crash cannot be matched to its build or its source maps.
 */
const PASS_THROUGH_KEYS = new Set([
  'stacktrace',
  'frames',
  'debugmeta',
  'modules',
  'sdk',
  'os',
  'runtime',
  'browser',
  'app',
  'culture',
  'eventid',
  'traceid',
  'spanid',
  'parentspanid',
  'release',
  'dist',
]);

const canonicalKey = (key: string): string => key.replace(/[_\-\s]/g, '').toLowerCase();

/**
 * `asha@example.co.in` — an address, which needs a dot in the domain.
 *
 * The `{1,64}` is not cosmetic and must not be relaxed to `+`. Unbounded, the
 * engine starts at every one of n positions, consumes the whole run looking for
 * an `@`, fails, and backtracks a character at a time — O(n²) on any long run
 * of `[\w.+-]` that contains no `@` at all. A JWT is exactly that (base64url is
 * `[\w-]` throughout, segments joined by dots), and so is any base64url blob.
 * Measured on this file's own `redactText`: 20k characters took 635ms, 80k took
 * 10.2s, 320k took over a minute.
 *
 * That cost lands in `beforeSend`, on the JS thread, while the app is already
 * crashing — a frozen phone on top of the fault being reported. 64 is the limit
 * RFC 5321 puts on a local part, so nothing real is lost by refusing to look
 * past it; the bound is what stops the retry from every start position.
 */
// The `(?<![\w.+-])` anchor makes the 64-char bound a real ceiling rather than
// a sliding window: without it, an over-length run like `a`×65`@x.com` would
// still match on its trailing 64 characters and be half-redacted (`a[email]`).
// Refusing to start mid-run means an over-length local part — which RFC 5321
// forbids anyway — is left untouched, not partially scrubbed.
const EMAIL = /(?<![\w.+-])[\w.+-]{1,64}@[\w-]+(?:\.[\w-]+)+/g;

/**
 * `9876543210@ybl`, `ravi.k@okaxis` — a UPI handle, which is the same shape
 * without the dot. Checked after email so an address is never mistaken for one.
 *
 * Bounded for the same reason as EMAIL, and comfortably above any real handle:
 * NPCI caps a VPA at 50 characters end to end, so 64 for the part before the
 * `@` cannot exclude one.
 */
const VPA = /(?<![\w.-])[\w.-]{2,64}@[a-z]{2,}\b/gi;

/**
 * `+91 98765 43210` in any of the spacings a keyboard produces. Always with a
 * country code, because `normalisePhone` refuses a number without one — which
 * is what makes it safe to leave bare digit runs alone, and bare digit runs are
 * how money is written.
 */
const PHONE = /\+\d[\d\s\-().]{6,18}\d/g;

/**
 * A long opaque run: an invite token (64 base36 characters), a JWT segment, a
 * session token. Anything with this much entropy is a credential or an
 * identifier of a person, never a diagnosis.
 */
const OPAQUE = /\b[A-Za-z0-9_-]{24,}\b/g;

/** Kept: a pointer to a row, not the row. */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Also kept: a plain hex run, which is what Sentry's own `event_id` and
 * `trace_id` are. Nothing Waves treats as a secret is hex — an invite token is
 * 64 base36 characters and a session token is a JWT — so this exemption costs
 * nothing and stops a report being detached from its own trace.
 */
const HEX_ID = /^[0-9a-f]+$/i;

/**
 * Postgres quotes the offending value back at you: `Key (name)=(Goa trip)
 * already exists`. That message travels through PostgREST into an edge
 * function's `error.message` and out into a report, carrying a row's contents
 * in a string nobody wrote by hand. The column name is kept — it is the
 * diagnosis — and the value is not.
 */
const PG_KEY_VALUE = /(\bKey \([^)]*\)=\()[^)]*\)/g;

/**
 * `waves_company_leave_policies_set` — a function or table name, long enough to
 * look opaque. Only whole lower-case words, which no token this app makes is.
 */
const WORDS = /^[a-z]+(?:[-_][a-z]+)+$/;

/** A URL, or a path standing on its own ("GET /join/…"), inside a sentence. */
const URL_IN_TEXT =
  /(?<![a-z0-9+.-])[a-z][a-z0-9+.-]{1,30}:\/\/[^\s"'<>`]*|(?<![^\s"'(=,])\/[^\s"'<>`]+/gi;

/** A request's own name: everything after the method is its URL, spaces included. */
const REQUEST = /^(GET|HEAD|POST|PUT|PATCH|DELETE|OPTIONS) (?=\/|[a-z][a-z0-9+.-]{1,30}:\/\/)/;

/** `tel:`, `mailto:` and the like are nothing but somebody's address. */
const CONTACT_LINK = /\b(tel|sms|mailto|geo):(?!\/\/)[^\s"'<>]+/gi;

/** `button[aria-label="Pay Ravi"]`: how the browser SDK names what was pressed. */
const ELEMENT_TEXT = /\[([a-z-]{1,30})="[^"]*"\]/gi;

/** Identity, wherever it appears in a sentence. */
export function redactText(input: string): string {
  const request = REQUEST.exec(input);
  if (request) return request[0] + redactUrl(input.slice(request[0].length));
  return redactIdentity(
    input
      .replace(ELEMENT_TEXT, '[$1]')
      .replace(CONTACT_LINK, `$1:${REDACTED}`)
      .replace(URL_IN_TEXT, redactUrl),
  );
}

function redactIdentity(input: string): string {
  return input
    .replace(PG_KEY_VALUE, `$1${REDACTED})`)
    .replace(EMAIL, '[email]')
    .replace(VPA, '[vpa]')
    .replace(PHONE, '[phone]')
    .replace(OPAQUE, (match) =>
      UUID.test(match) || HEX_ID.test(match) || WORDS.test(match) ? match : '[token]',
    );
}

/**
 * A URL, cut down to the route it is an example of.
 *
 * The query and the fragment go wholesale: PostgREST puts the filter there, a
 * sign-in comes back with its code there, and an invite carries its token there.
 * So does whoever is named before an `@` in the host.
 *
 * In the path only plain lower-case words stay, which is what route, table and
 * function names are made of. Anything else — an id, a token, a file somebody
 * named — becomes `[id]`. It is a list of what may stay rather than of pages to
 * hide, so a page added next year is covered. A route pattern (`/c/[groupId]`)
 * is already safe and comes back unchanged.
 */
export function redactUrl(input: string): string {
  const bare = input.replace(/[?#][\s\S]*$/, '');
  const parts = /^([a-z][a-z0-9+.-]*):\/\/([^/]*)([\s\S]*)$/i.exec(bare);
  if (!parts) return routeOf(bare);
  const [, scheme = '', authority = '', path = ''] = parts;
  const web = /^(https?|wss?)$/i.test(scheme);
  const host = authority.slice(authority.lastIndexOf('@') + 1);
  // In `wavesbusiness://join/<token>` the "host" is the first step of the path.
  if (!web) return `${scheme}://${routeOf(host + path)}`;
  // A bucket's own address: past the host it is all file names.
  if (/\.r2\.cloudflarestorage\.com$/i.test(host)) return `${scheme}://${host}/[path]`;
  return `${scheme}://${redactIdentity(host)}${routeOf(path)}`;
}

/** `team`, `leave-policy`, `_next`, `v1`; and `[groupId]`, `(tabs)`, `:id` of a pattern. */
const ROUTE_WORD = /^(?:[._]?[a-z]+(?:[-_][a-z]+)*|v\d{1,2}|\[[\w.-]+\]|\([\w-]+\)|:\w+|\*+|)$/;

/** Steps of Supabase Storage's own address; the first other word is the bucket. */
const STORAGE_WORD =
  /^(?:object|render|image|public|sign|authenticated|upload|resumable|list|info|move|copy|bucket)$/;

function routeOf(path: string): string {
  const steps = path.split('/');
  const storage = steps.findIndex((step, i) => step === 'storage' && steps[i + 1] === 'v1');
  if (storage !== -1) {
    const bucket = steps.findIndex((step, i) => i > storage + 1 && !STORAGE_WORD.test(step));
    if (bucket !== -1 && bucket < steps.length - 1) steps.splice(bucket + 1, Infinity, '[path]');
  }
  return steps
    .map((step, i) => {
      // An invite token is never a word, but nothing after `join` is worth the risk.
      const secret = steps[i - 1] === 'join' && !/^(?:\[.*\]|:\w+|)$/.test(step);
      return !secret && step.length <= 60 && ROUTE_WORD.test(step) ? step : '[id]';
    })
    .join('/');
}

/** How deep to walk before giving up; a Sentry event is nowhere near this. */
const MAX_DEPTH = 12;

/**
 * Walk anything and return it with the private parts removed.
 *
 * Structure is preserved — keys stay, arrays stay arrays — because a report
 * with the shape intact is still readable. Only the values change. Cycles and
 * exotic objects (Date, Error, class instances) are left alone rather than
 * half-copied into something misleading.
 */
export function scrub<T>(value: T): T {
  return walk(value, 0, new WeakSet()) as T;
}

function walk(value: unknown, depth: number, seen: WeakSet<object>): unknown {
  if (typeof value === 'string') return redactText(value);
  if (value === null || typeof value !== 'object') return value;
  if (depth >= MAX_DEPTH) return REDACTED;
  if (seen.has(value)) return REDACTED;
  seen.add(value);
  // Track the current path, not every object ever seen: a Sentry event often
  // references one object from two places, and dropping it from the set once its
  // children are walked keeps that a shared reference rather than a false cycle.
  try {
    return walkChildren(value, depth, seen);
  } finally {
    seen.delete(value);
  }
}

function walkChildren(value: object, depth: number, seen: WeakSet<object>): unknown {
  if (Array.isArray(value)) return value.map((entry) => walk(entry, depth + 1, seen));

  // Not a plain object — a Date, a RegExp, an Error, something with a
  // prototype. Copying it field by field would produce a lie, so it is passed
  // through as it is.
  const prototype: unknown = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) return value;

  const out: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value)) {
    const canonical = canonicalKey(key);
    if (PASS_THROUGH_KEYS.has(canonical)) {
      out[key] = entry;
      continue;
    }
    if (SENSITIVE_KEYS.has(canonical) || URL_VALUES_KEY.test(canonical)) {
      out[key] = REDACTED;
      continue;
    }
    // The whole value, so that a space in a file's name does not end the URL early.
    if (typeof entry === 'string' && URL_KEY.test(canonical) && looksLikeUrl(entry)) {
      out[key] = redactUrl(entry);
      continue;
    }
    out[key] = walk(entry, depth + 1, seen);
  }
  return out;
}

/**
 * `http.query`, `url.fragment`, `route.params.token`, `query_string`: span fields holding
 * exactly the part of a URL that `redactUrl` takes off.
 */
const URL_VALUES_KEY = /(?:^|\.)(?:query|querystring|fragment|hash|params?|parameters?)(?:\.|$)/;

/** Fields that hold one URL and nothing else, by the last part of their name. */
const URL_KEY = /(?:^|\.)(?:url|uri|href|full|target|to|from|path|route|referer|referrer)$/;

function looksLikeUrl(value: string): boolean {
  return /^(?:\/|[a-z][a-z0-9+.-]*:\/\/)/i.test(value);
}

/**
 * One timed step (a request, a screen) on its way out.
 *
 * Its `description` (`name` where the SDK streams spans, as on the web) is made by
 * the SDK ("GET https://…", a route), so unlike a description anywhere else it is
 * cut down rather than blanked: without it the timing says nothing.
 */
export function scrubSpan<T extends object>(span: T): T {
  const out = scrub(span) as Record<string, unknown>;
  for (const key of ['description', 'name']) {
    const title = (span as Record<string, unknown>)[key];
    if (typeof title === 'string') out[key] = redactText(title);
  }
  return out as T;
}

/** A whole timing report. The SDK does not send these through `beforeSend`. */
export function scrubTransaction<T extends object>(event: T): T {
  const { spans, ...rest } = event as { spans?: unknown };
  const out = scrub(rest) as T;
  return Array.isArray(spans) ? { ...out, spans: spans.map((s: object) => scrubSpan(s)) } : out;
}
