// Which websites can be shown inside Study Track (ADR-0060). The site itself
// decides, with a header, so the lists below hold what each one answered on
// 24 December 2026, tried in a frame in a real browser.
// `pnpm check:study-sites` asks them all again.
import { isSafeUrl } from './state';

/** How a link is studied: inside the app, or why it needs its own tab. */
export type SiteFit =
  /** It shows, and works, inside the app. */
  | 'inside'
  /** The site doesn't allow being shown inside another app. */
  | 'refuses'
  /** It would show, but part of it only runs in a tab of its own. */
  | 'own-tab'
  /** Never checked, such as the learner's own links: try it, and ask. */
  | 'ask'
  /** No web address, or not a secure one. */
  | 'none';

/** Sites that show and work in a frame. */
export const SITES_INSIDE: ReadonlySet<string> = new Set([
  'angular.dev',
  'api-security.owasp.org',
  'bbc.co.uk',
  'c4model.com',
  'cheatsheetseries.owasp.org',
  'dev.java',
  'docs.astral.sh',
  'docs.bullmq.io',
  'docs.pydantic.dev',
  'docs.pytest.org',
  'docs.python.org',
  'docs.spring.io',
  'fastapi.tiangolo.com',
  'francetravail.fr',
  'fullstackopen.com',
  'genai.owasp.org',
  'google.github.io',
  'hamel.dev',
  'java-programming.mooc.fi',
  'learngitbranching.js.org',
  'neetcode.io',
  'neon.com',
  'owasp.org',
  'pgexercises.com',
  'playwright.dev',
  // Ours: its deploy lets Study Track show it (`--framed-by`).
  'portfolio.ahmed-hrichi.workers.dev',
  'rabbitmq.com',
  'react.dev',
  'rxjs.dev',
  'techinterviewhandbook.org',
  'testcontainers.com',
  'testing-library.com',
  'typescriptlang.org',
  'ui5.github.io',
]);

/** Sites that refuse, with X-Frame-Options or frame-ancestors. */
export const SITES_REFUSING: ReadonlySet<string> = new Set([
  'anthropic.com',
  'anthropic.skilljar.com',
  'api.sap.com',
  'apprendre.tv5monde.com',
  'cap.cloud.sap',
  'community.sap.com',
  'deeplearning.ai',
  'developer.confluent.io',
  'developers.sap.com',
  'docs.claude.com',
  'docs.docker.com',
  'docs.github.com',
  'docs.ollama.com',
  'docs.semgrep.dev',
  'docs.stripe.com',
  'exercism.org',
  'francaisfacile.rfi.fr',
  'github.com',
  'huggingface.co',
  'industrialempathy.com',
  'langfuse.com',
  'learn.microsoft.com',
  'learn.n8n.io',
  'learnenglish.britishcouncil.org',
  'learning.sap.com',
  'martinfowler.com',
  'modelcontextprotocol.io',
  'oreilly.com',
  'portswigger.net',
  'postgresql.org',
  'refactoring.guru',
  'render.com',
  'sap-press.com',
  'spring.academy',
  'spring.io',
  'use-the-index-luke.com',
  // Its videos play in the Watch view; its other pages refuse.
  'm.youtube.com',
  'youtu.be',
  'youtube.com',
  'zaproxy.org',
]);

/**
 * Angular's tutorials and playground run a whole development server in the
 * page, which a browser only allows in a tab of its own: in a frame the text
 * shows, and the editor fails.
 */
const ANGULAR_EDITOR = /^\/(?:tutorials|playground)(?:\/|$)/;

function parse(url: string): URL | null {
  if (!isSafeUrl(url)) return null;
  try {
    return new URL(url);
  } catch {
    return null;
  }
}

const bare = (hostname: string) => hostname.replace(/^www\./, '');

/** The site a link leads to, as people write it: no "www."; '' for no link. */
export function siteHost(url: string): string {
  return bare(parse(url)?.hostname ?? '');
}

/** Whether a link can be studied inside the app. */
export function siteFit(url: string): SiteFit {
  const parsed = parse(url);
  if (!parsed) return 'none';
  const host = bare(parsed.hostname);
  if (SITES_REFUSING.has(host)) return 'refuses';
  if (host === 'angular.dev' && ANGULAR_EDITOR.test(parsed.pathname)) {
    return 'own-tab';
  }
  if (SITES_INSIDE.has(host)) return 'inside';
  // Our own apps refuse, unless their deploy names Study Track.
  return isOwnSite(url) ? 'refuses' : 'ask';
}

/**
 * The address the site view may load: the link itself, https only, without
 * a name or password in it. Null for anything else, so nothing but a web
 * page can ever be put in the frame.
 */
export function siteAddress(url: string): string | null {
  const parsed = parse(url);
  if (!parsed) return null;
  parsed.username = '';
  parsed.password = '';
  return parsed.href;
}

/**
 * Whether a link leads to one of the platform's own apps. Browsers count
 * them as one site, so inside Study Track they keep the same saved data as
 * in their own tab; any other site keeps the two apart.
 */
export function isOwnSite(url: string): boolean {
  return /\.ahmed-hrichi\.workers\.dev$/.test(parse(url)?.hostname ?? '');
}
