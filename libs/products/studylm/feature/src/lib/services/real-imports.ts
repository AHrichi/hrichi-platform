/**
 * Every entry point of the Angular packages lessons import from, as their
 * `package.json` lists them in version 22. Material and the CDK have one per
 * component and are left alone.
 */
const ENTRY_POINTS: Record<string, readonly string[]> = {
  '@angular/core': [
    'primitives/di',
    'primitives/event-dispatch',
    'primitives/signals',
    'rxjs-interop',
    'testing',
  ],
  '@angular/common': ['http', 'http/testing', 'testing', 'upgrade'],
  '@angular/router': ['testing', 'upgrade'],
  '@angular/forms': ['signals', 'signals/compat'],
  '@angular/platform-browser': ['animations', 'animations/async', 'testing'],
};

const ANGULAR_PATH = /(['"])(@angular\/[a-z-]+)\/([a-z0-9/-]+)\1/g;

/**
 * A block with Angular import paths that don't exist cut back to their
 * package. The small models write `@angular/core/rxjs-signals` again and
 * again, and proofreading leaves it in about half the time (ADR-0062); this
 * needs no judgement, only the list.
 */
export function withRealImports(data: unknown): unknown {
  if (typeof data === 'string') {
    return data.replace(
      ANGULAR_PATH,
      (whole, quote: string, name: string, entry: string) => {
        const known = ENTRY_POINTS[name];
        return !known || known.includes(entry)
          ? whole
          : `${quote}${name}${quote}`;
      },
    );
  }
  if (Array.isArray(data)) return data.map(withRealImports);
  if (data && typeof data === 'object') {
    return Object.fromEntries(
      Object.entries(data).map(([key, value]) => [key, withRealImports(value)]),
    );
  }
  return data;
}
