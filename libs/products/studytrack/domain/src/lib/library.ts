// Study Track's library (ADR-0036): what plays in the app, what takes a
// PDF, and the link that hands a skill to StudyLM.
import { formatDayYear, formatMonth, plural } from './dates';
import { allMaterials, materialsFor } from './materials';
import { FLUENT_CORE, type Material, MATERIAL_TYPES } from './materials.data';
import { estimateOf, gateChecks, isAsked } from './model';
import { phasesOf } from './phases';
import { isSkillNumber, MILESTONES } from './plan.data';
import { guideOf } from './roadmap';
import type { TrackState } from './state';
import { targetsOf } from './targets';
import {
  phaseOf,
  planSkills,
  type PlanShape,
  skillLabel,
  skillOf,
  trackOf,
} from './tracks';

const YOUTUBE_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'youtu.be',
]);
const VIDEO_ID = /^[\w-]{11}$/;
const LIST_ID = /^[\w-]{10,64}$/;
const PLAYER = 'https://www.youtube-nocookie.com/embed/';

/** How the player starts, and the page that listens to it. */
export interface YoutubeOptions {
  /** The second to start at: where the learner stopped. */
  start?: number;
  /** The page's origin: the player then reports its time to it. */
  origin?: string;
}

const ORIGIN = /^https?:\/\/[\w.-]+(?::\d{1,5})?$/;

/** The player's query: the list, the start and the listening page, checked. */
function playerQuery(list: string | null, options: YoutubeOptions): string {
  const query = new URLSearchParams();
  if (list) query.set('list', list);
  query.set('rel', '0');
  const start = options.start ?? 0;
  if (Number.isInteger(start) && start > 0 && start < 100_000) {
    query.set('start', String(start));
  }
  if (options.origin && ORIGIN.test(options.origin)) {
    query.set('enablejsapi', '1');
    query.set('origin', options.origin);
  }
  return query.toString();
}

/**
 * The nocookie player's address for a YouTube video or playlist link, or
 * null when the link is anything else. Only the ids pass through, checked,
 * so nothing from the link reaches the page as it was written.
 */
export function youtubeEmbed(
  url: string,
  options: YoutubeOptions = {},
): string | null {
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
    return `${PLAYER}${video}?${playerQuery(listOk ? list : null, options)}`;
  }
  if (parsed.pathname === '/playlist' && listOk) {
    return `${PLAYER}videoseries?${playerQuery(list, options)}`;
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

/**
 * The StudyLM domain each skill is studied under. Left out for the skills
 * that aren't software: the languages (#40) and the applications (#42).
 */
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
  35: 'architecture-patterns',
  36: 'frontend-web',
  37: 'security-testing',
  38: 'backend-distributed',
  39: 'frontend-web',
  41: 'languages-runtimes',
};

/** Whether StudyLM can teach a skill: it knows software. */
export function inStudyLm(skill: number): boolean {
  return skill in STUDYLM_DOMAINS;
}

/** Where StudyLM runs on its own. */
export const STUDYLM_URLS = {
  production: 'https://product-studylm.ahmed-hrichi.workers.dev',
  local: 'http://localhost:4307',
} as const;

/** The longest focus note StudyLM is sent (it adds it to its prompt). */
export const FOCUS_MAX = 2000;

const h = (n: number) => String(Math.round(n * 10) / 10);
const clip = (text: string, max: number) =>
  text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;

/** Where the learner is when they press Study in StudyLM. */
export interface FocusOptions {
  /** The material open in the reader or the Watch view. */
  readonly current?: Material | null;
  /** The page its PDF is open at. */
  readonly page?: number;
}

interface Piece {
  readonly text: string;
  /** Lower goes in first when the note has to be cut. */
  readonly rank: number;
  /** A heading shown only when one of its items is. */
  readonly head?: string;
}

/**
 * The focus notes for StudyLM's roadmap (ADR-0036): what the skill is for
 * in the plan, how many hours it gets, what the learner must be able to do,
 * what to learn, the materials in order with their notes and chapters, what
 * to build, the phase's gate, where the learner is now, and how to shape
 * the roadmap. Written in the learner's voice, as StudyLM puts it in its
 * prompt. Cut to FOCUS_MAX by dropping the least needed lines first.
 */
export function studyLmFocus(
  state: TrackState,
  skill: number,
  options: FocusOptions = {},
): string {
  if (!isSkillNumber(skill)) return '';
  const s = skillOf(state, skill);
  const phase = phaseOf(state, skill);
  const phases = phasesOf(state);
  const planned = estimateOf(state, skill);
  const logged = state.logs
    .filter((l) => l.s === skill)
    .reduce((sum, l) => sum + l.h, 0);
  const pieces: Piece[] = [];
  const add = (text: string, rank: number, head?: string) =>
    pieces.push({ text, rank, head });

  // Only the dates are read, so the days' hours don't matter.
  const targets = targetsOf(state, () => 1);
  const track = trackOf(state, s.n);
  const order = planSkills(state);
  const place = order.findIndex((other) => other.n === skill);
  add(
    `My plan: ${plural(phases.length, 'phase')} from December 2026 to ${formatMonth(targets.end, true)} (${phases.map((p) => p.name).join(', then ')}).`,
    5,
  );
  const standing =
    track === 'plan'
      ? `This subject is skill ${place + 1} of ${order.length} in my plan, "${s.name}", in phase ${phase.at}, ${phase.name}, whose gate is on ${formatDayYear(targets.gates[phase.at - 1])}. `
      : track === 'weekly'
        ? `This subject, "${s.name}", is one I practise every week beside my plan. `
        : `This subject, "${s.name}", is set aside in my plan for now. `;
  add(
    standing +
      `I already program. Size the roadmap for about ${h(planned)} hours` +
      (track === 'weekly' ? ' a week' : '') +
      (logged ? `; I have logged ${h(logged)} h so far.` : '.') +
      (state.done[skill] ? ' I marked it done, so aim at review.' : ''),
    0,
  );

  const guide = guideOf(skill);
  const goals = 'By the end I must be able to:';
  for (const can of guide.can) add(`- ${can}`, 1, goals);
  if (guide.learn.length) {
    add(`What to cover, in order: ${guide.learn.join('; ')}.`, 2);
  }

  const from = 'I study from, in this order:';
  const materials = materialsFor(skill, allMaterials(state)).filter(
    (m) => state.res[m.id] !== 'done' || m.id === options.current?.id,
  );
  for (const [i, m] of materials.entries()) {
    const about = [
      MATERIAL_TYPES[m.type],
      m.by,
      m.hours ? `${h(m.hours)} h` : '',
    ]
      .filter(Boolean)
      .join(', ');
    add(
      `- ${clip(m.title, 120)} (${about})` +
        (m.note && i < 3 ? `: ${clip(m.note, 110)}` : ''),
      i < 3 ? 3 : 6,
      from,
    );
    if (m.id === 'fluent') {
      const chapters = FLUENT_CORE.filter((c) => c.skill === skill);
      if (chapters.length) {
        add(
          `  Its chapters for this skill: ${chapters
            .map((c) => `${c.n} ${c.title}${c.skim ? ' (skim)' : ''}`)
            .join('; ')}.`,
          3,
          from,
        );
      }
    }
  }

  const builds = 'What I must have made by then:';
  for (const m of MILESTONES) {
    if (m.skill === skill && !m.retired) add(`- ${m.text}`, 4, builds);
  }
  if (track === 'plan') {
    const gate = `The phase ${phase.at} gate checks:`;
    for (const check of gateChecks(state, phase)) {
      if (isAsked(check)) add(`- ${check.text}`, 5, gate);
    }
  }

  const current = options.current;
  if (current) {
    add(
      `Right now I am on "${clip(current.title, 120)}"` +
        (options.page && options.page > 1 ? `, at page ${options.page}` : '') +
        '.',
      0,
    );
  }
  const next = track === 'plan' ? order[place + 1] : undefined;
  if (next) add(`Next in my plan: ${skillLabel(state, next.n)}.`, 7);
  add(
    'Make it practical: sections that build toward what I must be able to do, in the order of my materials, without programming basics, and flashcards and quiz questions on the same.',
    0,
  );

  // Keep the most needed lines that fit, then write them in their order.
  const kept = new Set<number>();
  const heads = new Set<string>();
  let length = 0;
  const ranked = pieces
    .map((p, i) => ({ p, i }))
    .sort((a, b) => a.p.rank - b.p.rank || a.i - b.i);
  for (const { p, i } of ranked) {
    const cost =
      p.text.length +
      1 +
      (p.head && !heads.has(p.head) ? p.head.length + 1 : 0);
    if (length + cost > FOCUS_MAX) continue;
    length += cost;
    kept.add(i);
    if (p.head) heads.add(p.head);
  }
  const lines: string[] = [];
  const written = new Set<string>();
  for (const [i, p] of pieces.entries()) {
    if (!kept.has(i)) continue;
    if (p.head && !written.has(p.head)) {
      lines.push(p.head);
      written.add(p.head);
    }
    lines.push(p.text);
  }
  return lines.join('\n');
}

/**
 * StudyLM's roadmap page with a skill handed over: StudyLM opens that
 * subject, or New Subject filled in with `focus` (see studyLmFocus), and
 * waits for the learner's press. The link carries the plan's words only:
 * nothing from a PDF.
 */
export function studyLmLink(
  state: PlanShape,
  base: string,
  skill: number,
  focus: string,
): string {
  const url = new URL('/roadmap', base);
  url.searchParams.set(
    'new',
    isSkillNumber(skill) ? skillOf(state, skill).name : `Skill ${skill}`,
  );
  url.searchParams.set(
    'domain',
    STUDYLM_DOMAINS[skill] ?? 'languages-runtimes',
  );
  url.searchParams.set('focus', focus.slice(0, FOCUS_MAX));
  url.searchParams.set('from', 'studytrack');
  return url.toString();
}
