import type { Route, Routes } from '@angular/router';

/**
 * Asks for the opened page's code before the app itself starts. Starting
 * keeps a slow phone busy for almost half a second, and the router only asks
 * after that. The router's own request then finds the code on its way.
 */
export function headStart(routes: Routes, path: string): void {
  const page = pageFor(routes, path.split('/').filter(Boolean));
  // Nothing to say here if it fails: the router asks again, and says so.
  Promise.resolve(page?.loadComponent?.()).catch(() => undefined);
}

/** The page at an address, looking through the frames around it. */
function pageFor(routes: Routes, parts: readonly string[]): Route | null {
  for (const route of routes) {
    const own = (route.path ?? '').split('/').filter(Boolean);
    if (!own.every((name, i) => name.startsWith(':') || name === parts[i])) {
      continue;
    }
    const rest = parts.slice(own.length);
    if (route.children) {
      const page = pageFor(route.children, rest);
      if (page) return page;
    } else if (own.length <= parts.length && rest.length === 0) {
      return route;
    }
  }
  return null;
}
