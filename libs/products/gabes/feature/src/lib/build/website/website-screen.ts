import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  type ActivitySetting,
  type Localized,
  parkDay,
} from '@ah/products/gabes/domain';
import {
  activeSeason,
  blankActivity,
  blankOffer,
  CARD_STYLES,
  type CardStyle,
  type ContentProblem,
  contentProblems,
  DEFAULT_SITE_CONTENT,
  HERO_STYLES,
  type HeroStyle,
  isSlug,
  MAX_ACTIVITIES,
  MAX_FAQ,
  MAX_GALLERY,
  MAX_OFFER_ACTIVITIES,
  MAX_COUNTDOWNS,
  MAX_OPEN_DAY_LIMIT,
  MAX_PER_SIGNUP,
  OPEN_DAY_ENTRIES,
  blankCountdown,
  newCountdownId,
  parseDinars,
  MAX_OFFERS,
  MAX_SEASON_WINDOWS,
  MAX_WHY,
  MAX_AISLE,
  MAX_BLOCKS,
  MAX_PER_ROW,
  MAX_ROWS,
  MAX_ZONES,
  perRowOf,
  planCapacity,
  planSeats,
  planProblems,
  PARTICLE_LEVELS,
  SEASON_IDS,
  type SeasonId,
  SEASONS,
  seasonWindowProblem,
  siteLogo,
  type SiteContent,
  type SiteImage,
  type SiteTexts,
  type TicketSettings,
  SITE_ACTIVITY_KINDS,
  filmTicket,
  SITE_LANGS,
  SITE_URL,
  suggestedWindows,
  text as textIn,
  ZONE_KINDS,
} from '@ah/products/gabes/domain/site';
import type { TextGroup } from './i18n/website-copy.en';
import type {
  SiteEdition,
  SiteScreening,
} from '@ah/products/gabes/data-access';
import {
  AhButton,
  AhFixAt,
  AhFixList,
  AhFoldSection,
  AhHint,
  AhNumberField,
  AhSegmentedControl,
  AhSelect,
  AhStepper,
  AhSwitch,
  type AhTabItem,
  AhTabs,
  FixLocator,
} from '@ah/ui';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { PARK_REMOTE } from '../../park/park-remote.token';
import { ImageField } from './image-field';
import { LocField } from './loc-field';
import { SeasonMotif } from './season-motif';
import { SITE_ADMIN } from './site-admin.token';
import { PageBuilder } from './page-builder';
import { TicketDesigner } from './ticket-designer';
import { TrailerField } from './trailer-field';
import { type EditLang, WebsiteI18n } from './website-i18n';
import { fixItems, fixTarget, tabOf, ticketOf } from './website-fixes';
import { WebsiteGuide } from './website-guide';
import { WizardService } from '../../wizard/wizard.service';
import { PageLead } from '../help/page-lead';

export type WebsiteTab =
  | 'guide'
  | 'theme'
  | 'layout'
  | 'texts'
  | 'activities'
  | 'offers'
  | 'events'
  | 'faq'
  | 'contact'
  | 'cinema'
  | 'tickets';

type Tab = WebsiteTab;

const TABS: readonly Tab[] = [
  'theme',
  'layout',
  'texts',
  'activities',
  'offers',
  'events',
  'faq',
  'contact',
  'cinema',
  'tickets',
  'guide',
];

type Group = 'look' | 'words' | 'cinema' | 'practical';

/**
 * The page's parts, by what someone wants to change (ADR-0052): eleven tabs
 * in a row showed three on a phone.
 */
const GROUPS: readonly {
  readonly id: Group;
  readonly tabs: readonly [Tab, ...Tab[]];
}[] = [
  { id: 'look', tabs: ['theme', 'layout'] },
  { id: 'words', tabs: ['texts', 'activities', 'offers', 'events', 'faq'] },
  { id: 'cinema', tabs: ['cinema', 'tickets'] },
  { id: 'practical', tabs: ['contact', 'guide'] },
];

/** Plain JSON, deeply writable: what an edit may change in its copy. */
type Draft<T> = T extends readonly (infer U)[]
  ? Draft<U>[]
  : T extends object
    ? { -readonly [K in keyof T]: Draft<T[K]> }
    : T;

const EMPTY: Localized = { ar: '', fr: '', en: '' };

/** The texts, in the order the home page shows them; long ones get a box. */
interface TextKey {
  key: keyof SiteTexts;
  long: boolean;
  required: boolean;
}

const TEXT_KEYS: readonly TextKey[] = [
  { key: 'banner', long: false, required: false },
  { key: 'tagline', long: false, required: false },
  { key: 'heroTitle', long: false, required: true },
  { key: 'heroSubtitle', long: true, required: false },
  { key: 'heroCta', long: false, required: true },
  { key: 'activitiesTitle', long: false, required: true },
  { key: 'activitiesIntro', long: true, required: false },
  { key: 'cinemaTitle', long: false, required: true },
  { key: 'cinemaIntro', long: true, required: false },
  { key: 'offersTitle', long: false, required: true },
  { key: 'offersIntro', long: true, required: false },
  { key: 'whyTitle', long: false, required: true },
  { key: 'galleryTitle', long: false, required: true },
  { key: 'hoursTitle', long: false, required: true },
  { key: 'hoursNote', long: true, required: false },
  { key: 'faqTitle', long: false, required: true },
  { key: 'locationTitle', long: false, required: true },
  { key: 'bookTitle', long: false, required: true },
  { key: 'bookIntro', long: true, required: false },
];

/** The Texts tab in parts, as the home page runs (2026-12-22). */
const TEXT_GROUPS: readonly {
  id: TextGroup;
  keys: readonly (keyof SiteTexts)[];
}[] = [
  {
    id: 'top',
    keys: ['banner', 'tagline', 'heroTitle', 'heroSubtitle', 'heroCta'],
  },
  { id: 'activities', keys: ['activitiesTitle', 'activitiesIntro'] },
  { id: 'cinema', keys: ['cinemaTitle', 'cinemaIntro'] },
  { id: 'offers', keys: ['offersTitle', 'offersIntro'] },
  { id: 'why', keys: ['whyTitle', 'galleryTitle'] },
  { id: 'hours', keys: ['hoursTitle', 'hoursNote', 'faqTitle'] },
  { id: 'book', keys: ['locationTitle', 'bookTitle', 'bookIntro'] },
];

/** The demo keeps photos as `blob:` addresses; they pass the checks there. */
function forChecks(c: SiteContent): SiteContent {
  return JSON.parse(
    JSON.stringify(c).replace(/"blob:[^"]*"/g, '"/demo-photo.jpg"'),
  ) as SiteContent;
}

function dinarsOf(millimes: number | null): string {
  return millimes === null ? '' : String(millimes / 1000);
}

/**
 * The public website from the team's side (ADR-0041): everything a
 * visitor sees, in the three languages, saved as a draft and published in
 * one step. The database keeps the draft and the published copy and checks
 * `site.manage`; the page says beforehand what would stop a publish.
 */
@Component({
  selector: 'ga-website-screen',
  imports: [
    PageLead,
    RouterLink,
    TrailerField,
    PageBuilder,
    AhButton,
    AhFixAt,
    AhFixList,
    AhFoldSection,
    AhNumberField,
    AhSegmentedControl,
    AhSelect,
    AhStepper,
    AhSwitch,
    AhTabs,
    ImageField,
    LocField,
    SeasonMotif,
    TicketDesigner,
    WebsiteGuide,
    AhHint,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  // "Show me the fix" (ADR-0047): the page's fields, found from its list.
  providers: [FixLocator],
  templateUrl: './website-screen.html',
  styleUrls: ['../build.scss', './website-screen.scss'],
})
export class WebsiteScreen {
  protected readonly copy = inject(WebsiteI18n);
  private readonly wizard = inject(WizardService);
  private readonly remote = inject(SITE_ADMIN);
  private readonly park = inject(PARK_REMOTE);

  protected readonly siteUrl = SITE_URL;
  protected readonly seasonIds = SEASON_IDS;
  protected readonly seasons = SEASONS;
  protected readonly textGroups = TEXT_GROUPS.map((g) => ({
    id: g.id,
    keys: g.keys.map((k) => TEXT_KEYS.find((t) => t.key === k)!),
  }));
  /** The "Write in" switch: one box per text, in this language. */
  protected readonly writeInOptions = computed(() => {
    const t = this.copy.t();
    return [
      ...SITE_LANGS.map((l) => ({ value: l as EditLang, label: t.langs[l] })),
      { value: 'all' as EditLang, label: t.writeInAll },
    ];
  });
  /** The film the Tickets tab opens on, from a night's "Its ticket". */
  protected readonly ticketFilm = signal<string | null>(null);
  /** A question or reason just added: it opens, the others stay folded. */
  protected readonly justAdded = signal<string | null>(null);
  protected readonly activityKinds = SITE_ACTIVITY_KINDS;
  protected readonly zoneKinds = ZONE_KINDS;
  protected readonly limits = {
    activities: MAX_ACTIVITIES,
    offers: MAX_OFFERS,
    gallery: MAX_GALLERY,
    faq: MAX_FAQ,
    why: MAX_WHY,
    windows: MAX_SEASON_WINDOWS,
    zones: MAX_ZONES,
    rows: MAX_ROWS,
    perRow: MAX_PER_ROW,
    aisle: MAX_AISLE,
  };

  protected readonly tab = signal<Tab>('theme');
  protected readonly content = signal<SiteContent>(DEFAULT_SITE_CONTENT);
  private readonly saved = signal<SiteContent>(DEFAULT_SITE_CONTENT);
  protected readonly edition = signal<SiteEdition | null>(null);
  protected readonly loaded = signal(false);
  protected readonly busy = signal(false);
  protected readonly problem = signal('');
  protected readonly message = signal('');
  protected readonly justPublished = signal(false);
  protected readonly activities = signal<readonly ActivitySetting[]>([]);
  protected readonly newSlug = signal('');
  protected readonly newOfferSlug = signal('');

  // Movie nights, loaded with the cinema tab.
  protected readonly nights = signal<readonly SiteScreening[] | null>(null);
  protected readonly nightEdits = signal<
    Readonly<Record<string, SiteScreening>>
  >({});
  protected readonly nightMessage = signal('');

  protected readonly today = parkDay(new Date());
  protected readonly dirty = computed(() => this.content() !== this.saved());

  protected readonly problems = computed<readonly ContentProblem[]>(() => {
    const c = this.content();
    return contentProblems(this.remote.demo ? forChecks(c) : c);
  });

  /** Each problem, where it is and what to do: a tap goes there. */
  protected readonly fixes = computed(() =>
    fixItems(this.problems(), this.content(), {
      t: this.copy.t(),
      tk: this.copy.tk(),
      lang: this.copy.lang(),
    }),
  );
  private readonly locator = inject(FixLocator);
  private readonly designer = viewChild(TicketDesigner);

  /** How many things to fix each tab has. */
  private readonly toFix = computed(() => {
    const counts = new Map<Tab, number>();
    for (const p of this.problems()) {
      const t = tabOf(p.at);
      counts.set(t, (counts.get(t) ?? 0) + 1);
    }
    return counts;
  });
  protected readonly group = computed<Group>(
    () => GROUPS.find((g) => g.tabs.includes(this.tab()))?.id ?? 'look',
  );
  protected readonly groups = computed(() =>
    GROUPS.map(({ id, tabs }) => {
      const n = tabs.reduce((sum, t) => sum + (this.toFix().get(t) ?? 0), 0);
      const name = this.copy.t().groups[id];
      return { value: id, label: n ? `${name} (${n})` : name };
    }),
  );
  /** The tabs of the part chosen. */
  protected readonly tabs = computed<readonly AhTabItem<Tab>[]>(() => {
    const names = this.tabNames();
    const shown = GROUPS.find((g) => g.id === this.group())?.tabs ?? TABS;
    return shown.map((id) => ({
      id,
      label: names[id],
      count: this.toFix().get(id) || undefined,
    }));
  });
  /** Each part opens where it was left. */
  private readonly lastIn = new Map<Group, Tab>();

  protected setGroup(id: Group): void {
    const first = GROUPS.find((g) => g.id === id)?.tabs[0];
    const tab = this.lastIn.get(id) ?? first;
    if (tab) this.setTab(tab);
  }

  protected readonly tabNames = computed<Readonly<Record<Tab, string>>>(
    () => this.copy.t().tabs,
  );

  protected readonly modeOptions = computed(() => [
    { value: 'auto' as const, label: this.copy.t().theme.auto },
    { value: 'fixed' as const, label: this.copy.t().theme.fixed },
  ]);
  protected readonly particleOptions = computed(() =>
    PARTICLE_LEVELS.map((value) => ({
      value,
      label: this.copy.t().theme.particleLevels[value],
    })),
  );
  protected readonly heroOptions = computed(() =>
    HERO_STYLES.map((value) => ({
      value,
      label: this.copy.t().layout.heroStyles[value],
    })),
  );
  protected readonly cardOptions = computed(() =>
    CARD_STYLES.map((value) => ({
      value,
      label: this.copy.t().layout.cardStyles[value],
    })),
  );

  protected readonly showing = computed(() =>
    activeSeason(this.content().theme, this.today),
  );

  protected readonly zoneProblems = computed(() =>
    planProblems(this.content().cinema),
  );

  protected readonly capacity = computed(() => {
    const plan = this.content().cinema;
    return { seats: planSeats(plan), people: planCapacity(plan) };
  });

  /** Next year's dates are worth suggesting from October. */
  protected readonly suggestYear = (() => {
    const [y, m] = this.today.split('-').map(Number);
    return m >= 10 ? y + 1 : y;
  })();

  constructor() {
    void this.load();
    // A problem's tab first, and on the Tickets tab its film's ticket.
    this.locator.setResolver((at) => {
      this.setTab(tabOf(at));
      const film = ticketOf(at, this.content());
      if (film !== undefined) {
        this.ticketFilm.set(film);
        this.designer()?.pick(film);
      }
      return fixTarget(at);
    });
    // `?tab=layout` opens that tab: the guide's links and the tour's steps.
    inject(ActivatedRoute)
      .queryParamMap.pipe(takeUntilDestroyed())
      .subscribe((q) => {
        const wanted = q.get('tab');
        if (wanted && (TABS as readonly string[]).includes(wanted)) {
          this.setTab(wanted as Tab);
        }
      });
  }

  /** The guide's "Show me": the tour, from that part's step. */
  protected showMe(step: string, opener: HTMLElement | null): void {
    this.wizard.startAt(step, opener);
  }

  // ------------------------------------------------------------ helpers --

  protected local(l: Localized): string {
    return this.copy.build.local(l);
  }

  /** A text as the owner writes it: in the "Write in" language. */
  protected written(l: Localized): string {
    const lang = this.copy.editLang();
    return textIn(l, lang === 'all' ? this.copy.lang() : lang);
  }

  /** Texts of a Texts part still to write, in any language. */
  protected toFinish(keys: readonly TextKey[]): number {
    const texts = this.content().texts;
    return keys.filter(
      (k) => k.required && SITE_LANGS.some((l) => !texts[k.key][l].trim()),
    ).length;
  }

  protected hasOwnTicket(title: string): boolean {
    return !!filmTicket(this.content().tickets, title);
  }

  /** The savebar's "What to fix": the first problem, shown. */
  protected showFirstFix(): void {
    const first = this.fixes()[0];
    if (first) void this.locator.go(first.path, first.what);
  }

  /** A night's "Its ticket": the Tickets tab, on that film. */
  protected designTicketOf(title: string): void {
    this.ticketFilm.set(title);
    this.setTab('tickets');
    globalThis.scrollTo?.({ top: 0 });
  }

  /** A text not yet written in one of the site's languages. */
  protected missingIn(l: Localized): boolean {
    return SITE_LANGS.some((lang) => !l[lang].trim());
  }

  /** One of a list's items, folded unless it was just added. */
  protected itemOpen(path: string, index: number): boolean {
    return this.justAdded() === `${path}.${index}`;
  }

  protected value(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  /** A whole number from a box, or null when it's empty. */
  protected numberOf(event: Event): number | null {
    const raw = this.value(event).trim().replace(',', '.');
    if (!raw) return null;
    const n = Number(raw);
    return Number.isFinite(n) ? n : null;
  }

  protected dinars(millimes: number | null): string {
    return dinarsOf(millimes);
  }

  protected setTickets(tickets: TicketSettings): void {
    this.edit((d) => {
      d.tickets = structuredClone(tickets) as unknown as Draft<TicketSettings>;
    });
  }

  protected edit(change: (draft: Draft<SiteContent>) => void): void {
    const draft = structuredClone(this.content()) as Draft<SiteContent>;
    change(draft);
    this.content.set(draft as SiteContent);
    this.message.set('');
    this.justPublished.set(false);
  }

  /** Sets one value, by its place: `texts.heroTitle`, `activities.2.visible`. */
  protected setAt(path: string, value: unknown): void {
    this.edit((d) => {
      const keys = path.split('.');
      const last = keys.pop() ?? '';
      let node = d as unknown as Record<string, unknown>;
      for (const k of keys) node = node[k] as Record<string, unknown>;
      node[last] = value;
    });
  }

  /** An offer takes in an activity, or no longer does; in the site's order. */
  protected toggleOfferActivity(i: number, slug: string): void {
    this.edit((d) => {
      const o = d.offers[i];
      if (!o) return;
      const on = o.activities.includes(slug);
      const next = new Set(
        on ? o.activities.filter((s) => s !== slug) : [...o.activities, slug],
      );
      o.activities = d.activities
        .map((a) => a.slug)
        .filter((s) => next.has(s))
        .slice(0, MAX_OFFER_ACTIVITIES);
    });
  }

  private listAt(d: Draft<SiteContent>, path: string): unknown[] {
    let node: unknown = d;
    for (const k of path.split('.'))
      node = (node as Record<string, unknown>)[k];
    return node as unknown[];
  }

  protected addTo(path: string, item: unknown): void {
    let at = 0;
    this.edit((d) => {
      at = this.listAt(d, path).push(structuredClone(item)) - 1;
    });
    this.justAdded.set(`${path}.${at}`);
  }

  protected removeAt(path: string, index: number): void {
    this.edit((d) => this.listAt(d, path).splice(index, 1));
  }

  protected moveIn(path: string, index: number, step: -1 | 1): void {
    this.edit((d) => {
      const list = this.listAt(d, path);
      const to = index + step;
      if (to < 0 || to >= list.length) return;
      const [item] = list.splice(index, 1);
      list.splice(to, 0, item);
    });
  }

  protected readonly emptyText = EMPTY;
  protected readonly blankFaq = { q: EMPTY, a: EMPTY };
  protected readonly blankWhy = { title: EMPTY, body: EMPTY };

  protected setTab(id: Tab): void {
    const group = GROUPS.find((g) => g.tabs.includes(id))?.id;
    if (group) this.lastIn.set(group, id);
    this.tab.set(id);
    if (id !== 'tickets') this.ticketFilm.set(null);
    // Fresh each time: nights are added on the Soirées cinéma page. The
    // Tickets tab lists their films, each of which may have its own ticket.
    if (id === 'cinema' || id === 'tickets') void this.loadNights();
  }

  protected slugOf(text: string): string {
    return text
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 60);
  }

  protected slugTaken(slug: string): boolean {
    const c = this.content();
    return (
      c.activities.some((a) => a.slug === slug) ||
      c.offers.some((o) => o.slug === slug)
    );
  }

  // ---------------------------------------------------------------- theme --

  protected setMode(mode: 'auto' | 'fixed'): void {
    this.edit((d) => (d.theme.mode = mode));
  }

  protected setFixed(season: SeasonId): void {
    this.edit((d) => {
      d.theme.fixed = season;
      d.theme.mode = 'fixed';
    });
  }

  protected windowProblem(i: number): string {
    const w = this.content().theme.windows[i];
    const p = w ? seasonWindowProblem(w) : null;
    return p ? this.copy.t().theme.windowProblems[p] : '';
  }

  protected addWindow(): void {
    this.edit((d) =>
      d.theme.windows.push({
        season: 'summer',
        from: this.today,
        to: this.today,
      }),
    );
  }

  /** Adds the year's suggested dates that aren't there yet. */
  protected suggest(): void {
    this.edit((d) => {
      const have = new Set(
        d.theme.windows.map((w) => `${w.season}:${w.from.slice(0, 4)}`),
      );
      for (const w of suggestedWindows(this.suggestYear)) {
        if (!have.has(`${w.season}:${w.from.slice(0, 4)}`))
          d.theme.windows.push({ ...w });
      }
      d.theme.windows.sort((a, b) => a.from.localeCompare(b.from));
      d.theme.windows.splice(MAX_SEASON_WINDOWS);
    });
  }

  protected greetingOf(season: SeasonId): Localized {
    return this.content().theme.greetings[season] ?? EMPTY;
  }

  protected heroOf(season: SeasonId): SiteImage | null {
    const url = this.content().theme.heroImages[season];
    return url ? { url, alt: EMPTY } : null;
  }

  protected setSeasonHero(season: SeasonId, image: SiteImage | null): void {
    this.edit((d) => {
      if (image) d.theme.heroImages[season] = image.url;
      else delete d.theme.heroImages[season];
    });
  }

  protected setGreeting(season: SeasonId, text: Localized): void {
    this.edit((d) => {
      if (text.ar.trim() || text.fr.trim() || text.en.trim()) {
        d.theme.greetings[season] = text;
      } else {
        delete d.theme.greetings[season];
      }
    });
  }

  // --------------------------------------------------------------- layout --

  protected setHero(style: HeroStyle): void {
    this.edit((d) => (d.layout.hero = style));
  }

  protected setCards(style: CardStyle): void {
    this.edit((d) => (d.layout.cards = style));
  }

  /** The owner's logo, else the park's own (built into both apps). */
  protected readonly logoUrl = computed(() => siteLogo(this.content()));

  protected logo(): SiteImage {
    return { url: this.logoUrl(), alt: EMPTY };
  }

  protected shareImage(): SiteImage | null {
    const url = this.content().seo.shareImage;
    return url ? { url, alt: EMPTY } : null;
  }

  // ----------------------------------------------------------- activities --

  /**
   * The park's own activities the site doesn't have yet, texts and all: a
   * site published before one was added (camping) gets it in one tap.
   */
  protected readonly readyActivities = computed(() => {
    const mine = this.content().activities;
    return DEFAULT_SITE_CONTENT.activities.filter(
      (a) => !mine.some((m) => m.slug === a.slug || m.kind === a.kind),
    );
  });

  /** Said where it was tapped: the page's own line says "not saved yet". */
  protected readonly readyNote = signal('');

  protected addReady(slug: string): void {
    const ready = this.readyActivities().find((a) => a.slug === slug);
    if (!ready || this.slugTaken(slug)) return;
    this.edit((d) =>
      d.activities.push({
        ...structuredClone(ready),
        visible: true,
      } as Draft<SiteContent>['activities'][number]),
    );
    this.readyNote.set(
      this.copy.t().activities.readyAdded(this.local(ready.name)),
    );
  }

  protected addActivity(): void {
    const slug = this.slugOf(this.newSlug());
    if (!isSlug(slug) || this.slugTaken(slug)) return;
    this.edit((d) =>
      d.activities.push(
        blankActivity(slug) as Draft<SiteContent>['activities'][number],
      ),
    );
    this.newSlug.set('');
  }

  protected readonly maxCountdowns = MAX_COUNTDOWNS;
  protected readonly maxPerSignup = MAX_PER_SIGNUP;
  protected readonly maxOpenDayLimit = MAX_OPEN_DAY_LIMIT;
  protected readonly entryOptions = computed(() =>
    OPEN_DAY_ENTRIES.map((value) => ({
      value,
      label: this.copy.t().events.entries[value],
    })),
  );

  /** A price typed in dinars, kept in millimes; a bad one stays as null. */
  protected millimesOf(event: Event): number | null {
    const m = parseDinars(this.value(event));
    return m === null || Number.isNaN(m) ? null : m;
  }

  protected addCountdown(): void {
    this.edit((d) => {
      if (d.countdowns.length >= MAX_COUNTDOWNS) return;
      const id = newCountdownId(d.countdowns.map((x) => x.id));
      d.countdowns.push(
        blankCountdown(id) as Draft<SiteContent>['countdowns'][number],
      );
    });
  }

  protected addOffer(): void {
    const slug = this.slugOf(this.newOfferSlug());
    if (!isSlug(slug) || this.slugTaken(slug)) return;
    this.edit((d) =>
      d.offers.push(blankOffer(slug) as Draft<SiteContent>['offers'][number]),
    );
    this.newOfferSlug.set('');
  }

  protected parkActivityName(id: string): string {
    const a = this.activities().find((x) => x.id === id);
    return a ? this.local(a.name) : id;
  }

  // --------------------------------------------------------------- cinema --

  protected addZone(): void {
    this.edit((d) => {
      const n = d.cinema.zones.length + 1;
      d.cinema.zones.push({
        id: `zone-${n}`,
        name: { ...EMPTY },
        blurb: { ...EMPTY },
        kind: 'chair',
        priceMillimes: null,
        rows: 3,
        blocks: [4, 4],
        aisle: 1,
        seatsPer: 1,
        color: '#4b7bd8',
      });
    });
  }

  protected readonly blockCountOptions = Array.from(
    { length: MAX_BLOCKS },
    (_, k) => ({ value: String(k + 1), label: String(k + 1) }),
  );
  protected readonly perRowOf = perRowOf;

  /** 0, 1, … n − 1, for drawing a zone's preview. */
  protected range(n: number): number[] {
    return Array.from({ length: Math.max(0, Math.floor(n)) }, (_, k) => k);
  }

  /** More or fewer blocks in a row; a new block copies the last one. */
  protected setBlockCount(i: number, value: string): void {
    const n = Math.min(MAX_BLOCKS, Math.max(1, Number(value) || 1));
    this.edit((d) => {
      const zone = d.cinema.zones[i];
      if (!zone) return;
      const blocks = zone.blocks.slice(0, n);
      while (blocks.length < n) blocks.push(blocks.at(-1) ?? 5);
      zone.blocks = blocks;
    });
  }

  /** The most a block can hold, so the row stays within the limit. */
  protected blockMax(blocks: readonly number[], b: number): number {
    const others = blocks.reduce((s, n, k) => (k === b ? s : s + n), 0);
    return Math.max(1, MAX_PER_ROW - others);
  }

  protected setPrice(i: number, event: Event): void {
    const dt = this.numberOf(event);
    this.setAt(
      `cinema.zones.${i}.priceMillimes`,
      dt === null ? null : Math.round(dt * 1000),
    );
  }

  protected night(id: string): SiteScreening | null {
    return (
      this.nightEdits()[id] ?? this.nights()?.find((n) => n.id === id) ?? null
    );
  }

  protected editNight(id: string, change: Partial<SiteScreening>): void {
    const base = this.night(id);
    if (!base) return;
    this.nightEdits.update((m) => ({ ...m, [id]: { ...base, ...change } }));
    this.nightMessage.set('');
  }

  protected nightPoster(id: string): SiteImage | null {
    const url = this.night(id)?.posterUrl;
    return url ? { url, alt: EMPTY } : null;
  }

  /** How many coming nights are on the site, of how many. */
  protected readonly nightsOnSite = computed(() => {
    const list = (this.nights() ?? []).filter((n) => !n.cancelled);
    return {
      on: list.filter((n) => n.published).length,
      all: list.length,
    };
  });

  protected async saveNight(id: string): Promise<void> {
    const n = this.night(id);
    if (!n) return;
    await this.run(async () => {
      await this.storeNight(n);
      this.nightMessage.set(this.copy.t().nights.savedNight);
    });
  }

  /**
   * "On the site" takes effect at once, as a switch does: the night goes
   * on (or off) the site without a second button. Its other unsaved
   * changes wait for "Save this night" (or Publish).
   */
  protected async setNightOnSite(id: string, on: boolean): Promise<void> {
    const saved = this.nights()?.find((x) => x.id === id);
    if (!saved) return;
    await this.run(async () => {
      await this.remote.setScreeningPublic(id, {
        ...this.publicFields(saved),
        published: on,
      });
      this.nights.update(
        (all) =>
          all?.map((x) => (x.id === id ? { ...x, published: on } : x)) ?? null,
      );
      const pending = this.nightEdits()[id];
      if (pending) {
        this.nightEdits.update((m) => ({
          ...m,
          [id]: { ...pending, published: on },
        }));
      }
      const t = this.copy.t().nights;
      this.nightMessage.set(
        on ? t.nowOnSite(saved.title) : t.offSite(saved.title),
      );
    });
  }

  private publicFields(n: SiteScreening) {
    return {
      published: n.published,
      posterUrl: n.posterUrl,
      synopsis: n.synopsis,
      trailerYoutube: n.trailerYoutube,
      trailerVideoUrl: n.trailerVideoUrl,
      payWithinHours: n.payWithinHours,
    };
  }

  /** The times to pay a night can give, and "no limit". */
  protected readonly payOptions = computed(() => {
    const n = this.copy.t().nights;
    return [
      { value: '', label: n.payNone },
      ...[2, 4, 6, 12, 24, 48].map((h) => ({
        value: String(h),
        label: n.payHours(h),
      })),
    ];
  });

  protected setPayWithin(id: string, value: string | null): void {
    const hours = value ? Number(value) : null;
    this.editNight(id, { payWithinHours: hours });
  }

  private async storeNight(n: SiteScreening): Promise<void> {
    await this.remote.setScreeningPublic(n.id, this.publicFields(n));
    this.nights.update(
      (all) => all?.map((x) => (x.id === n.id ? n : x)) ?? null,
    );
    this.nightEdits.update((m) => {
      const rest = { ...m };
      delete rest[n.id];
      return rest;
    });
  }

  protected nightWhen(n: SiteScreening): string {
    return this.copy.when(n.startsAt);
  }

  // ------------------------------------------------------- save, publish --

  protected undo(): void {
    this.content.set(this.saved());
    this.message.set('');
  }

  protected async save(): Promise<void> {
    await this.run(async () => {
      const c = this.content();
      await this.remote.saveDraft(c);
      this.saved.set(c);
      this.edition.set(await this.remote.edition());
      this.message.set(this.copy.t().status.saved);
    });
  }

  protected async publish(): Promise<void> {
    if (this.problems().length) {
      this.problem.set(this.copy.t().problemsTitle);
      return;
    }
    await this.run(async () => {
      // A night's poster or story changed but not saved goes online too.
      for (const n of Object.values(this.nightEdits())) {
        if (n) await this.storeNight(n);
      }
      const c = this.content();
      const version = await this.remote.publish(c);
      this.saved.set(c);
      this.edition.set(await this.remote.edition());
      this.message.set(this.copy.t().status.publishedNow(String(version)));
      this.justPublished.set(true);
    });
  }

  private async run(work: () => Promise<void>): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    this.problem.set('');
    try {
      await work();
    } catch (error) {
      this.problem.set(this.copy.failure(error));
    } finally {
      this.busy.set(false);
    }
  }

  private async load(): Promise<void> {
    try {
      const edition = await this.remote.edition();
      this.edition.set(edition);
      this.content.set(edition.draft);
      this.saved.set(edition.draft);
    } catch (error) {
      this.problem.set(this.copy.failure(error));
    } finally {
      this.loaded.set(true);
    }
    try {
      this.activities.set(await this.park.activitySettings());
    } catch {
      // Linking to the park's activities is a nicety; the page works without.
    }
  }

  private async loadNights(): Promise<void> {
    try {
      this.nights.set(await this.remote.screenings());
    } catch (error) {
      this.nights.set([]);
      this.problem.set(this.copy.failure(error));
    }
  }
}
