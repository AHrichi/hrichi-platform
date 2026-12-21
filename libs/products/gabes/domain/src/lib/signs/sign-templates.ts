import { ACTIVITY_KINDS } from '../activity-settings';
import type { ActivityKind, Lang, Localized } from '../models';
import { type ElementKind, GAME_KINDS } from '../build/models';
import {
  type LogoCorner,
  normalizeDesign,
  RULE_TOPICS,
  type RuleTopic,
  type SignArrangement,
  type SignDesign,
  type SignalWord,
  type SignLighting,
  type SignThemeId,
  type SignType,
  type SymbolPlace,
  type TextAlign,
} from './sign-model';
import { type Orientation, type SignSizeId, sizeIn } from './sign-sizes';

/**
 * The ready-made signs: one per sign type, one per kind of activity on the
 * status board, one per kind of course element in the build library. The
 * words live in the copy files (`signs/i18n/sign-text.*.ts`, by template
 * id), so a template here is its shape: type, size, symbols, layout.
 */

export type TemplateGroup = 'type' | 'activity' | 'element';

export interface SignTemplate {
  readonly id: string;
  readonly group: TemplateGroup;
  readonly type: SignType;
  /** The activity kind or element kind it is made for. */
  readonly forKind?: ActivityKind | ElementKind;
  readonly size: SignSizeId;
  readonly orientation: Orientation;
  readonly symbols: readonly string[];
  readonly signalWord: SignalWord | null;
  readonly symbolPlace: SymbolPlace;
  readonly arrangement: SignArrangement;
  readonly align: TextAlign;
  readonly numbered: boolean;
  readonly theme: SignThemeId;
  /** How many step lines its words carry, and what each covers. */
  readonly topics?: readonly (RuleTopic | null)[];
  readonly viewingDistanceM: number;
  readonly lighting?: SignLighting;
}

/** A template's words in one language, from the copy files. */
export interface TemplateText {
  readonly title: string;
  readonly body: string;
  readonly steps: readonly string[];
  readonly footer?: string;
}

type Shape = Omit<SignTemplate, 'id' | 'group' | 'type'>;

const BOARD: Shape = {
  size: 'a3',
  orientation: 'portrait',
  symbols: [],
  signalWord: null,
  symbolPlace: 'top',
  arrangement: 'stacked',
  align: 'start',
  numbered: true,
  theme: 'blue',
  viewingDistanceM: 2,
};

const SAFETY: Shape = {
  size: 'a4',
  orientation: 'portrait',
  symbols: [],
  signalWord: null,
  symbolPlace: 'top',
  arrangement: 'stacked',
  align: 'center',
  numbered: false,
  theme: 'plain',
  // Read from the path or the entrance queue.
  viewingDistanceM: 3,
};

const t = (
  id: string,
  type: SignType,
  shape: Shape,
  more: Partial<Shape> = {},
): SignTemplate => ({ id, group: 'type', type, ...shape, ...more });

export const TYPE_TEMPLATES: readonly SignTemplate[] = [
  t('rules-board', 'rules', BOARD, {
    size: 'a1',
    symbols: ['m-harness', 'm-helmet', 'm-clipped', 'p-unclip'],
    topics: RULE_TOPICS,
    viewingDistanceM: 2,
  }),
  t('how-to', 'how-to', BOARD, {
    symbols: ['i-info'],
    topics: [null, null, null],
  }),
  t('hazard-danger', 'hazard', SAFETY, {
    signalWord: 'danger',
    symbols: ['w-drop'],
    symbolPlace: 'left',
    size: 'p400x300',
    orientation: 'landscape',
    topics: [null, null],
  }),
  t('hazard-warning', 'hazard', SAFETY, {
    signalWord: 'warning',
    symbols: ['w-zipline'],
    symbolPlace: 'left',
    size: 'p400x300',
    orientation: 'landscape',
    topics: [null],
  }),
  t('hazard-caution', 'hazard', SAFETY, {
    signalWord: 'caution',
    symbols: ['w-slippery'],
    symbolPlace: 'left',
    size: 'p300x200',
    orientation: 'landscape',
    topics: [],
  }),
  t('no-smoking', 'prohibition', SAFETY, {
    symbols: ['p-smoking'],
    size: 'a5',
  }),
  t('never-unclip', 'prohibition', SAFETY, {
    symbols: ['p-unclip'],
    size: 'p300x200',
    orientation: 'landscape',
    symbolPlace: 'left',
    // On the course: read from the platform.
    viewingDistanceM: 1.5,
  }),
  t('staff-only', 'prohibition', SAFETY, { symbols: ['p-entry'] }),
  t('no-food-on-course', 'prohibition', SAFETY, {
    symbols: ['p-food', 'p-phone'],
    size: 'p400x300',
    orientation: 'landscape',
  }),
  t('wear-equipment', 'mandatory', SAFETY, {
    symbols: ['m-harness', 'm-helmet', 'm-shoes'],
    size: 'p600x400',
    orientation: 'landscape',
  }),
  t('stay-clipped', 'mandatory', SAFETY, {
    symbols: ['m-clipped'],
    size: 'p300x200',
    orientation: 'landscape',
    symbolPlace: 'left',
    // On the course: read from the platform.
    viewingDistanceM: 1.5,
  }),
  t('children-accompanied', 'mandatory', SAFETY, { symbols: ['m-accompany'] }),
  t('fall-hazard', 'warning', SAFETY, { symbols: ['w-drop'] }),
  t('archery-range', 'warning', SAFETY, {
    symbols: ['w-projectiles'],
    size: 'p600x400',
    orientation: 'landscape',
    symbolPlace: 'left',
    viewingDistanceM: 10,
  }),
  t('first-aid', 'emergency', SAFETY, {
    symbols: ['e-first-aid', 'e-arrow-right'],
    theme: 'green',
    size: 'p400x300',
    orientation: 'landscape',
  }),
  t('assembly-point', 'emergency', SAFETY, {
    symbols: ['e-assembly'],
    theme: 'green',
    viewingDistanceM: 15,
    size: 'a2',
  }),
  t('emergency-phone', 'emergency', SAFETY, {
    symbols: ['e-phone'],
    theme: 'green',
    symbolPlace: 'left',
    size: 'p300x200',
    orientation: 'landscape',
    topics: [null, null],
  }),
  t('extinguisher', 'fire', SAFETY, {
    symbols: ['f-extinguisher'],
    theme: 'red',
    size: 'a5',
  }),
  t('emergency-exit', 'wayfinding', SAFETY, {
    symbols: ['e-exit', 'e-arrow-right'],
    theme: 'green',
    size: 'p400x300',
    orientation: 'landscape',
    viewingDistanceM: 15,
  }),
  t('direction', 'wayfinding', SAFETY, {
    symbols: ['i-zipline', 'i-arrow-right'],
    theme: 'neutral',
    size: 'p600x400',
    orientation: 'landscape',
    viewingDistanceM: 15,
  }),
  t('playground-board', 'notice', BOARD, {
    symbols: ['i-info', 'e-phone'],
    theme: 'neutral',
    numbered: false,
    topics: [null, null, null, null],
    size: 'a3',
    viewingDistanceM: 2,
  }),
  t('opening-hours', 'notice', BOARD, {
    symbols: ['i-clock'],
    theme: 'neutral',
    numbered: false,
    topics: [null, null, null],
    size: 'a3',
    viewingDistanceM: 3,
  }),
  t('weather-closure', 'notice', BOARD, {
    symbols: ['i-wind', 'i-storm'],
    theme: 'neutral',
    numbered: false,
    topics: [null, null],
    size: 'a3',
    viewingDistanceM: 3,
  }),
];

const HOWTO: Shape = {
  ...BOARD,
  size: 'a2',
  topics: [null, null, null, null, null],
  viewingDistanceM: 3,
};

const ACTIVITY_SYMBOLS: Readonly<Record<ActivityKind, readonly string[]>> = {
  zipline: ['i-zipline', 'm-harness', 'm-helmet'],
  climbing: ['i-climbing', 'm-harness', 'm-helmet'],
  archery: ['i-archery', 'w-projectiles'],
  'mini-golf': ['i-golf'],
  cinema: ['i-cinema', 'e-exit'],
};

export const ACTIVITY_TEMPLATES: readonly SignTemplate[] = ACTIVITY_KINDS.map(
  (kind) => ({
    id: `activity-${kind}`,
    group: 'activity',
    type: 'how-to',
    forKind: kind,
    ...HOWTO,
    symbols: ACTIVITY_SYMBOLS[kind],
  }),
);

/** The symbol for each kind of element on its board. */
const ELEMENT_SYMBOLS: Readonly<Record<ElementKind, readonly string[]>> = {
  tower: ['i-group', 'm-clipped'],
  platform: ['i-group', 'm-clipped'],
  'cable-span': ['i-one-person', 'm-clipped'],
  zipline: ['i-zipline', 'i-one-person'],
  bridge: ['i-ropes', 'i-one-person'],
  net: ['i-one-person', 'm-clipped'],
  'plank-steps': ['i-one-person', 'm-clipped'],
  'hanging-beams': ['i-one-person', 'm-clipped'],
  'hanging-logs': ['i-one-person', 'm-clipped'],
  barrel: ['i-one-person', 'm-clipped'],
  ladder: ['i-one-person', 'm-clipped'],
  stairs: ['i-one-person'],
  pole: ['p-climbing'],
  'climbing-wall': ['m-clipped', 'i-one-person'],
  'paintball-field': ['w-projectiles', 'm-general'],
  'ground-anchor': ['p-touch'],
  other: ['i-one-person', 'm-clipped'],
  fence: [],
  'trunk-guard': [],
  'main-gate': [],
  'side-gate': [],
  toilet: [],
  kitchen: [],
  'meeting-room': [],
  cinema: [],
  house: [],
};

/** The element kinds that get a board: the games, not the site's buildings. */
export const SIGN_ELEMENT_KINDS: readonly ElementKind[] = GAME_KINDS;

const PROHIBITED_ELEMENTS: ReadonlySet<ElementKind> = new Set([
  'pole',
  'ground-anchor',
]);

export const ELEMENT_TEMPLATES: readonly SignTemplate[] =
  SIGN_ELEMENT_KINDS.map((kind) => {
    const prohibition = PROHIBITED_ELEMENTS.has(kind);
    return {
      id: `element-${kind}`,
      group: 'element',
      type: prohibition ? 'prohibition' : 'how-to',
      forKind: kind,
      ...(prohibition ? SAFETY : BOARD),
      size: 'p400x300',
      orientation: 'landscape',
      symbolPlace: 'left',
      symbols: ELEMENT_SYMBOLS[kind],
      numbered: !prohibition,
      topics: prohibition ? [] : [null, null, null],
      // Read from the platform before the element.
      viewingDistanceM: 1.5,
    } satisfies SignTemplate;
  });

export const SIGN_TEMPLATES: readonly SignTemplate[] = [
  ...TYPE_TEMPLATES,
  ...ACTIVITY_TEMPLATES,
  ...ELEMENT_TEMPLATES,
];

const TEMPLATE_BY_ID = new Map(SIGN_TEMPLATES.map((x) => [x.id, x]));

export function signTemplate(id: string): SignTemplate | null {
  return TEMPLATE_BY_ID.get(id) ?? null;
}

/** The template for an activity's kind, or for an element's. */
export function templateForKind(
  kind: ActivityKind | ElementKind,
  group: 'activity' | 'element',
): SignTemplate | null {
  return signTemplate(`${group}-${kind}`);
}

const localized = (pick: (l: Lang) => string): Localized => ({
  ar: pick('ar'),
  fr: pick('fr'),
  en: pick('en'),
});

export interface FromTemplate {
  readonly id: string;
  readonly now: string;
  readonly name: string;
  readonly langs?: readonly Lang[];
  readonly subject?: SignDesign['subject'];
  readonly logo?: {
    readonly imageId: string;
    readonly aspect: number;
    readonly corner: LogoCorner;
  } | null;
}

/**
 * A new design from a template and its words. Each step keeps its topic
 * from the template, so a rules board's norm check can see what it covers.
 */
export function designFromTemplate(
  template: SignTemplate,
  texts: Readonly<Record<Lang, TemplateText>>,
  options: FromTemplate,
): SignDesign {
  const { widthMm, heightMm } = sizeIn(template.size, template.orientation);
  const count = Math.max(
    ...(['ar', 'fr', 'en'] as const).map((l) => texts[l].steps.length),
  );
  const steps = Array.from({ length: count }, (_, i) => {
    const topic = template.topics?.[i] ?? null;
    return {
      text: localized((l) => texts[l].steps[i] ?? ''),
      ...(topic ? { topic } : {}),
    };
  });
  return normalizeDesign({
    v: 1,
    id: options.id,
    name: options.name,
    type: template.type,
    templateId: template.id,
    subject: options.subject ?? null,
    widthMm,
    heightMm,
    langs: options.langs ?? ['ar', 'fr', 'en'],
    arrangement: template.arrangement,
    align: template.align,
    symbolPlace: template.symbolPlace,
    symbolScale: 1,
    signalWord: template.signalWord,
    symbols: template.symbols,
    title: localized((l) => texts[l].title),
    body: localized((l) => texts[l].body),
    steps,
    numbered: template.numbered,
    footer: localized((l) => texts[l].footer ?? ''),
    theme: template.theme,
    customColour: '#1f6f8b',
    logo: options.logo ?? null,
    photo: null,
    viewingDistanceM: template.viewingDistanceM,
    lighting: template.lighting ?? 'normal',
    createdAt: options.now,
    updatedAt: options.now,
  });
}

/** A blank design of a type, for "start from nothing". */
export function blankText(): Readonly<Record<Lang, TemplateText>> {
  const empty: TemplateText = { title: '', body: '', steps: [] };
  return { ar: empty, fr: empty, en: empty };
}
