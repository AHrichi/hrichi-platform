// Study Track's library (ADR-0036): what plays in the app, what takes a
// PDF, and the link that hands a skill to StudyLM.
import type { Material } from './materials.data';
import { PHASES, SKILLS } from './plan.data';

const YOUTUBE_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'youtu.be',
]);
const VIDEO_ID = /^[\w-]{11}$/;
const LIST_ID = /^[\w-]{10,64}$/;
const PLAYER = 'https://www.youtube-nocookie.com/embed/';

/**
 * The nocookie player's address for a YouTube video or playlist link, or
 * null when the link is anything else. Only the ids pass through, checked,
 * so nothing from the link reaches the page as it was written.
 */
export function youtubeEmbed(url: string): string | null {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  if (parsed.protocol !== 'https:' || !YOUTUBE_HOSTS.has(parsed.hostname)) {
    return null;
  }
  const list = parsed.searchParams.get('list');
  const listOk = list !== null && LIST_ID.test(list);
  let video: string | null = null;
  if (parsed.hostname === 'youtu.be') {
    video = parsed.pathname.slice(1);
  } else if (parsed.pathname === '/watch') {
    video = parsed.searchParams.get('v');
  } else {
    const match = /^\/(?:embed|shorts|live)\/([^/]+)$/.exec(parsed.pathname);
    video = match?.[1] ?? null;
  }
  if (video !== null && VIDEO_ID.test(video)) {
    return listOk
      ? `${PLAYER}${video}?list=${list}&rel=0`
      : `${PLAYER}${video}?rel=0`;
  }
  if (parsed.pathname === '/playlist' && listOk) {
    return `${PLAYER}videoseries?list=${list}&rel=0`;
  }
  return null;
}

/**
 * Whether a material can hold a PDF: a book or an article from the plan, or
 * anything but a video the learner added (a book they bought, say). Online
 * docs and courses are read where they are.
 */
export function canAttachPdf(
  material: Pick<Material, 'type' | 'mine'>,
): boolean {
  if (material.type === 'yt') return false;
  return (
    material.mine === true ||
    material.type === 'book' ||
    material.type === 'article'
  );
}

/** StudyLM's subject areas (its `SoftwareEngineeringDomain`): the link's contract. */
export type StudyLmDomain =
  | 'languages-runtimes'
  | 'frontend-web'
  | 'backend-distributed'
  | 'data-structures-algos'
  | 'databases-storage'
  | 'devops-cloud-networking'
  | 'architecture-patterns'
  | 'security-testing';

/** The StudyLM domain each skill is studied under. */
export const STUDYLM_DOMAINS: Readonly<Record<number, StudyLmDomain>> = {
  1: 'languages-runtimes',
  2: 'backend-distributed',
  3: 'databases-storage',
  4: 'devops-cloud-networking',
  5: 'security-testing',
  6: 'security-testing',
  7: 'security-testing',
  8: 'devops-cloud-networking',
  9: 'backend-distributed',
  10: 'backend-distributed',
  11: 'security-testing',
  12: 'devops-cloud-networking',
  13: 'security-testing',
  14: 'languages-runtimes',
  15: 'frontend-web',
  16: 'architecture-patterns',
  17: 'backend-distributed',
  18: 'backend-distributed',
  19: 'backend-distributed',
  20: 'architecture-patterns',
  21: 'devops-cloud-networking',
  22: 'architecture-patterns',
  23: 'architecture-patterns',
  24: 'backend-distributed',
  25: 'frontend-web',
  26: 'frontend-web',
  27: 'languages-runtimes',
  28: 'databases-storage',
  29: 'backend-distributed',
  30: 'architecture-patterns',
  31: 'devops-cloud-networking',
  32: 'backend-distributed',
  33: 'backend-distributed',
  34: 'languages-runtimes',
};

/** Where StudyLM runs on its own. */
export const STUDYLM_URLS = {
  production: 'https://product-studylm.ahmed-hrichi.workers.dev',
  local: 'http://localhost:4307',
} as const;

const FOCUS_MAX = 500;

/**
 * StudyLM's roadmap page with a skill handed over: StudyLM opens that
 * subject, or New Subject filled in, and waits for the learner's press.
 * The link carries the skill's name, its domain and material titles only.
 */
export function studyLmLink(
  base: string,
  skill: number,
  materials: readonly string[],
): string {
  const s = SKILLS.find((k) => k.n === skill);
  const phase = PHASES.find((p) => p.n === s?.phase);
  let focus = `From my study plan: Phase ${phase?.n ?? '?'}, ${phase?.name ?? ''}, about ${s?.hours ?? 0} h.`;
  if (materials.length) {
    focus += ' Studying from: ';
    for (const [i, title] of materials.entries()) {
      const piece = (i ? '; ' : '') + title;
      if (focus.length + piece.length + 1 > FOCUS_MAX) break;
      focus += piece;
    }
    focus += '.';
  }
  const url = new URL('/roadmap', base);
  url.searchParams.set('new', s?.name ?? `Skill ${skill}`);
  url.searchParams.set(
    'domain',
    STUDYLM_DOMAINS[skill] ?? 'languages-runtimes',
  );
  url.searchParams.set('focus', focus.slice(0, FOCUS_MAX));
  url.searchParams.set('from', 'studytrack');
  return url.toString();
}
