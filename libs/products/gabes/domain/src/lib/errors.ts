/**
 * Error tracking (feature 24): an error on a staff phone reaches the
 * developer instead of being lost. Reports go to the venue's own Supabase
 * project (no other company sees them), and they are cleaned on the phone
 * first: no email, phone number, token, query string or long code leaves
 * it.
 */

export interface ErrorReport {
  /** Made on the phone. */
  readonly id: string;
  readonly at: string;
  /** The same error, wherever and whenever: for grouping. */
  readonly fingerprint: string;
  readonly name: string;
  readonly message: string;
  /** The first lines of the stack, cleaned. */
  readonly stack: string | null;
  /** The screen, with ids replaced: `/incidents/:id`. */
  readonly route: string;
  /** Browser and system, briefly: `Chrome 131 · Android`. */
  readonly device: string;
  /**
   * Which build of the app: commit and day, `efdb672 2026-12-01`, or
   * `dev`. Null on reports sent before builds were stamped.
   */
  readonly build: string | null;
}

/** A build stamp: letters, digits, spaces and `.+-_`, 40 at most. */
export const BUILD_STAMP = /^[\w.+ -]{1,40}$/;

/**
 * The build this code is, from the stamp written into it after the build
 * (`tools/scripts/stamp-build.mjs`). Unstamped (a dev server, a test) or
 * malformed reads as `dev`.
 */
export function buildOf(stamp: string): string {
  return BUILD_STAMP.test(stamp) && !stamp.startsWith('__') ? stamp : 'dev';
}

export const MAX_ERROR_MESSAGE = 500;
export const MAX_STACK_LINES = 8;

const RULES: readonly (readonly [RegExp, string])[] = [
  // Tokens first: a JWT contains dots and would look like other things.
  [/eyJ[\w-]+\.[\w-]+\.[\w-]+/g, '[token]'],
  [/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, '[email]'],
  // Query strings and fragments carry keys and codes.
  [/([a-z]+:\/\/[^\s?#'"]+)[?#][^\s'")]*/gi, '$1'],
  [/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, ':id'],
  // Long runs of digits: phone numbers, card-like numbers.
  [/\+?\d[\d\s-]{6,}\d/g, '[number]'],
  // Long opaque strings: keys, secrets, hashes.
  [/\b[\w-]{32,}\b/g, '[code]'],
];

/** The text with anything personal or secret replaced, and bounded. */
export function scrub(text: string, max = MAX_ERROR_MESSAGE): string {
  let out = text;
  for (const [pattern, replacement] of RULES) {
    out = out.replace(pattern, replacement);
  }
  out = out.trim();
  return out.length > max ? `${out.slice(0, max)}…` : out;
}

/** A path with its ids replaced, so the same screen reads the same. */
export function routeShape(path: string): string {
  const bare = path.split(/[?#]/)[0] ?? '';
  return (
    bare
      .split('/')
      .map((part) =>
        /^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(part) ||
        /^\d+$/.test(part) ||
        /^demo-[\w-]+$/.test(part)
          ? ':id'
          : part,
      )
      .join('/') || '/'
  );
}

/** A short, stable hash (FNV-1a, 32 bit) as 8 hex digits. */
function hash(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

/**
 * The same error twice gets the same fingerprint: its name, its message
 * with numbers and ids flattened, and where it was thrown.
 */
export function fingerprint(
  name: string,
  message: string,
  stack: string | null,
): string {
  const where =
    (stack ?? '')
      .split('\n')
      .map((l) => l.trim())
      .find((l) => /^at |@/.test(l)) ?? '';
  const flat = (s: string) => s.replace(/\d+/g, '#').replace(/:id/g, '#');
  return hash(
    `${name}|${flat(message)}|${flat(where.replace(/:\d+:\d+/, ''))}`,
  );
}

/** The first lines of a stack, cleaned. */
export function shortStack(stack: string | undefined): string | null {
  if (!stack) return null;
  return (
    stack
      .split('\n')
      .slice(0, MAX_STACK_LINES)
      .map((line) => scrub(line, 300))
      .join('\n') || null
  );
}

/** `Chrome 131 · Android`: enough to reproduce, nothing that identifies. */
export function deviceOf(userAgent: string): string {
  const browser =
    /(Edg|OPR|SamsungBrowser|Firefox|CriOS|Chrome|Version)\/(\d+)/.exec(
      userAgent,
    );
  const name = browser
    ? ({
        Edg: 'Edge',
        OPR: 'Opera',
        SamsungBrowser: 'Samsung Internet',
        CriOS: 'Chrome',
        Version: 'Safari',
      }[browser[1] as string] ?? browser[1])
    : 'Unknown browser';
  const system = /Android/.test(userAgent)
    ? 'Android'
    : /iPhone|iPad|iPod/.test(userAgent)
      ? 'iOS'
      : /Windows/.test(userAgent)
        ? 'Windows'
        : /Mac OS X/.test(userAgent)
          ? 'macOS'
          : /Linux/.test(userAgent)
            ? 'Linux'
            : 'Unknown system';
  return browser ? `${name} ${browser[2]} · ${system}` : `${name} · ${system}`;
}

/** Errors the phone sends at most per page load: a loop can't flood. */
export const MAX_REPORTS_PER_LOAD = 20;

/** A group of the same error, for the owner's list. */
export interface ErrorGroup {
  readonly fingerprint: string;
  readonly name: string;
  readonly message: string;
  readonly route: string;
  readonly count: number;
  readonly lastAt: string;
  readonly devices: readonly string[];
  /** The builds it was seen in, newest stamp last. */
  readonly builds: readonly string[];
  readonly stack: string | null;
}

/** Stamps in the order of their day (`abc1234 2026-12-01`), then by name. */
function byDay(a: string, b: string): number {
  const day = (s: string) => /\d{4}-\d{2}-\d{2}$/.exec(s)?.[0] ?? '';
  return day(a).localeCompare(day(b)) || a.localeCompare(b);
}

/** Reports grouped by fingerprint, the most recent group first. */
export function groupErrors(reports: readonly ErrorReport[]): ErrorGroup[] {
  const groups = new Map<string, ErrorReport[]>();
  for (const r of reports) {
    groups.set(r.fingerprint, [...(groups.get(r.fingerprint) ?? []), r]);
  }
  return [...groups.values()]
    .map((all) => {
      const latest = [...all].sort((a, b) => b.at.localeCompare(a.at))[0];
      if (!latest) throw new Error('empty group');
      return {
        fingerprint: latest.fingerprint,
        name: latest.name,
        message: latest.message,
        route: latest.route,
        count: all.length,
        lastAt: latest.at,
        devices: [...new Set(all.map((r) => r.device))].sort(),
        builds: [
          ...new Set(
            all.map((r) => r.build).filter((b): b is string => b !== null),
          ),
        ].sort(byDay),
        stack: latest.stack,
      };
    })
    .sort((a, b) => b.lastAt.localeCompare(a.lastAt));
}
