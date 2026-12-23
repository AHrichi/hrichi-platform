import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  CHAIR_M,
  chairCount,
  type CinemaSeating,
  cinemaLayout,
  cinemaToPlan,
  fitCinemaSize,
  reseatElement,
  SEATING_LIMITS,
  seatingOf,
  blankPalm,
  palmUsers as palmUsersOf,
  withoutPalm,
  canTurn,
  connectLine,
  deleteElement,
  frontOf,
  resizeElement,
  shapeOutline,
  SIZE_LIMITS,
  type SizeDim,
  sizeDims,
  sizeOf,
  turnElement,
  turnOf,
  freeSpot,
  nudge,
  type CourseElement,
  dropLastEnd,
  type LineEnd,
  lineEnds,
  spotPlaces,
  distanceBetween,
  mapTiles,
  nextPalmCode,
  planGeo,
  tileZoom,
  toLatLon,
  nextCode,
  addCorner,
  dropLastCorner,
  fenceCorners,
  fixOf,
  insertCorner,
  mergeFix,
  moveCorner,
  offFromGps,
  polygonArea,
  removeCornerAt,
  ROUGH_FIX_M,
  GAME_KINDS,
  placeByGps,
  SITE_KINDS,
  toPlan,
  fromScreenAxes,
  normTurn,
  toScreenAxes,
  type ElementKind,
  elementPath,
  LINE_KINDS as DOMAIN_LINE_KINDS,
  fromSighting,
  gpsLayout,
  nearest,
  type Palm,
  pathLength,
  planBounds,
  type PlanPoint,
  roundPoint,
} from '@ah/products/gabes/domain';
import {
  defaultWall,
  faceOffset,
  WALL_MOUNT_KINDS,
  mountWall,
  WALL_PLAN_GAP_M,
} from '@ah/products/gabes/domain/howto';
import {
  fieldFromTemplate,
  fieldOutline,
  fieldToPlan,
  footprint,
  houseFromTemplate,
  isWall,
  LAYOUT_KINDS,
  layoutOf,
} from '@ah/products/gabes/domain/scene';
import { KIND_ICONS, KindIcon, PALM_ICON } from '../shared/kind-icon';
import { AhButton, AhNumberField, AhStepper } from '@ah/ui';
import { BuildI18n } from '../build-i18n';
import { BuildStore } from '../build-store';
import {
  EditHistory,
  historyStoreOf,
  type Saver,
  typingIn,
  undoKey,
  undoShelfKey,
  type StepOutcome,
} from '../shared/edit-history';
import { UndoBar } from '../shared/undo-bar';
import { type GpsFailure, takeGpsFix } from '../shared/gps-fix';
import { type Sighting, SightingTool } from '../shared/sighting';
import { PageLead } from '../help/page-lead';

/** An SVG box, in metres, y down (so north is up on screen). */
interface Box {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

type Ref =
  | { readonly type: 'palm'; readonly id: string }
  | { readonly type: 'element'; readonly id: string };

/** What a tray chip puts on the map. */
type Drop =
  | { readonly type: 'kind'; readonly kind: ElementKind }
  | { readonly type: 'palm'; readonly id: string }
  | { readonly type: 'new-palm' };

const MAP_KEY = 'gabes.build.map';
const TURN_KEY = 'gabes.build.plan-turn';

/**
 * The maps that can go under the plan: free, keyless and allowed to be
 * kept for use offline. A satellite view isn't here: the free ones need a
 * paid account or an API key and forbid keeping tiles.
 */
export type MapLayer = 'osm' | 'hot' | 'topo' | 'none';
export const MAP_LAYERS: readonly MapLayer[] = ['osm', 'hot', 'topo', 'none'];
const LAYER_TILES: Record<
  Exclude<MapLayer, 'none'>,
  {
    readonly url: string;
    readonly maxZoom: number;
    readonly credit: string;
    readonly link: string;
  }
> = {
  osm: {
    url: 'https://tile.openstreetmap.org',
    maxZoom: 19,
    credit: 'OpenStreetMap',
    link: 'https://www.openstreetmap.org/copyright',
  },
  hot: {
    url: 'https://a.tile.openstreetmap.fr/hot',
    maxZoom: 19,
    credit: 'OpenStreetMap, HOT, OSM France',
    link: 'https://www.openstreetmap.org/copyright',
  },
  topo: {
    url: 'https://a.tile.opentopomap.org',
    maxZoom: 17,
    credit: 'OpenStreetMap, SRTM, OpenTopoMap (CC-BY-SA)',
    link: 'https://opentopomap.org/about',
  },
};

/** A chip being dragged from the tray. */
interface Ghost {
  readonly drop: Drop;
  readonly label: string;
  readonly x: number;
  readonly y: number;
  readonly startX: number;
  readonly startY: number;
  /** False until the finger has gone towards the map, not along the row. */
  readonly dragging: boolean;
}

/** Something on the map being moved. */
interface Move {
  readonly ref: Ref;
  readonly from: PlanPoint;
  readonly at: PlanPoint;
  readonly pointerId: number;
  readonly startX: number;
  readonly startY: number;
  readonly moved: boolean;
  /**
   * It was selected when pressed, so a drag moves it. A drag that starts
   * on anything else pans the map instead: looking round never moves
   * things by accident.
   */
  readonly armed: boolean;
}

/** Games that run from one point to another. */
const LINE_KINDS: ReadonlySet<ElementKind> = DOMAIN_LINE_KINDS;

/** Within this, a drop lands on the palm or tower under it, m. */
const SNAP_M = 2.5;
/** A press that moves less than this is a tap, px. */
const TAP_PX = 6;

/** Below this the panel is a sheet over the map, not a side column. */
function isPhoneWidth(): boolean {
  return !globalThis.matchMedia?.('(min-width: 64rem)').matches;
}
/** The smallest area shown, m. */
const MIN_SPAN_M = 30;
const MARGIN_M = 6;

/**
 * The site plan (ADR-0037): the palms and the games seen from above, north
 * up, in metres. Palms are dragged into place (or placed from GPS, or by a
 * camera sighting from one already placed); games are dropped from the
 * tray and joined to the palms they hang on. A line's length goes to the
 * cable calculator. It is a sketch to build by, not a survey.
 */
@Component({
  selector: 'ga-plan-screen',
  imports: [
    PageLead,
    AhButton,
    AhNumberField,
    AhStepper,
    KindIcon,
    RouterLink,
    SightingTool,
    UndoBar,
  ],
  host: { '(document:keydown)': 'onKey($event)' },
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './plan-screen.html',
  styleUrls: ['../build.scss', './plan-screen.scss'],
})
export class PlanScreen {
  protected readonly i18n = inject(BuildI18n);
  protected readonly store = inject(BuildStore);
  private readonly router = inject(Router);
  private readonly svg = viewChild<ElementRef<SVGSVGElement>>('map');
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly wrap = viewChild<ElementRef<HTMLElement>>('wrap');

  /**
   * The panel over the map (a sheet on phones, the side column on wide
   * screens): it opens on what is selected, or on "Add" when nothing is,
   * so nothing below the map has to be scrolled to.
   */
  protected readonly sheetOpen = signal(!isPhoneWidth());
  /** The selected thing's less used actions. */
  protected readonly more = signal(false);

  protected readonly gameKinds = GAME_KINDS;
  protected readonly siteKinds = [...SITE_KINDS];
  protected readonly selected = signal<Ref | null>(null);
  /** A new selection forgets the picked corner and any question. */
  private readonly forgetPicks = effect(() => {
    this.selected();
    this.corner.set(null);
    this.confirmPalm.set(false);
  });
  /** Tap mode: the next tap on the map places this. */
  protected readonly placing = signal<Drop | null>(null);
  /** Tap mode: the next palm tapped joins the selected line. */
  protected readonly connecting = signal(false);
  protected readonly ghost = signal<Ghost | null>(null);
  protected readonly move = signal<Move | null>(null);
  protected readonly message = signal('');
  /** A game or palm to open, from a "Show on plan" link. */
  private linked: string | null =
    inject(ActivatedRoute).snapshot.queryParamMap.get('select');
  private readonly openLinked = effect(() => {
    const id = this.linked;
    if (!id || !this.store.loaded()) return;
    untracked(() => {
      this.linked = null;
      const state = this.store.state();
      if (state.elements.has(id)) this.selected.set({ type: 'element', id });
      else if (state.palms.has(id)) this.selected.set({ type: 'palm', id });
    });
  });
  /**
   * Undo and redo for everything the plan changes (ADR-0037, undo
   * addendum): each action is one step, whatever it saves.
   */
  protected readonly history = new EditHistory(historyStoreOf(this.store));
  /** The step being recorded, while an action runs. */
  private saver: Saver | null = null;
  /** The toast that offers to undo a delete. */
  protected readonly deletedText = signal<string | null>(null);
  /** Asking before a palm is deleted. */
  protected readonly confirmPalm = signal(false);
  /** The selected fence's corner picked on the map (0 = its start). */
  protected readonly corner = signal<number | null>(null);
  /** A fence corner being dragged, and where it is now. */
  private readonly cornerDrag = signal<{
    readonly pointerId: number;
    readonly index: number;
    readonly at: PlanPoint | null;
  } | null>(null);
  protected readonly kindIcons = KIND_ICONS;
  protected readonly palmIcon = PALM_ICON;
  /** The area shown; null fits everything. */
  private readonly view = signal<Box | null>(null);
  /** Pointers down on the map's background, for panning and pinching. */
  private readonly pointers = new Map<number, { x: number; y: number }>();
  private gesture: {
    box: Box;
    points: Map<number, PlanPoint>;
    /** The turn, and the two fingers' angle on screen, at the start. */
    turn: number;
    angle: number | null;
  } | null = null;

  protected readonly sightTarget = signal('');
  /** Where the pointer is while a line is being run on, on the plan. */
  protected readonly cursor = signal<PlanPoint | null>(null);
  /** The pointer dragging the selected line's end handle. */
  private endDrag: number | null = null;
  /** Waiting for the GPS. */
  protected readonly locating = signal(false);
  /** OpenStreetMap under the plan, once the plan is tied to it. */
  /** Elements a failed inspection closed: drawn in red until one passes. */
  protected readonly closedIds = computed(
    () => new Set(this.store.closed().keys()),
  );
  protected readonly layer = signal<MapLayer>(readLayer());
  protected readonly mapOn = computed(() => this.layer() !== 'none');
  protected readonly layers = MAP_LAYERS;
  protected readonly layerMenu = signal(false);
  protected readonly layerTiles = computed(() => {
    const l = this.layer();
    return l === 'none' ? null : LAYER_TILES[l];
  });
  /** How far the plan is turned on screen, degrees clockwise. */
  protected readonly turn = signal(readTurn());
  private readonly keepTurn = effect(() => {
    const t = this.turn();
    try {
      globalThis.localStorage?.setItem(TURN_KEY, String(t));
    } catch {
      // Not remembered: north up next time.
    }
  });
  /** Two fingers turned far enough to mean it: the plan turns with them. */
  private turning = false;
  /** The map's width on screen, px: for the tiles' zoom. */
  private readonly pxWidth = signal(0);

  constructor() {
    // The history stays on the phone, for this person: still there after a reload.
    effect(() => this.history.attach(undoShelfKey('plan', this.store.who())));
    const destroy = inject(DestroyRef);
    afterNextRender(() => {
      this.measureTop();
      const onResize = () => this.measureTop();
      window.addEventListener('resize', onResize);
      destroy.onDestroy(() => window.removeEventListener('resize', onResize));
      const el = this.svg()?.nativeElement;
      if (!el || typeof ResizeObserver === 'undefined') return;
      // What sits above the map (a banner, a title in another language)
      // changes where it starts.
      const above = new ResizeObserver(() =>
        requestAnimationFrame(() => this.measureTop()),
      );
      above.observe(globalThis.document.body);
      destroy.onDestroy(() => above.disconnect());
      const watch = new ResizeObserver(() => this.pxWidth.set(el.clientWidth));
      watch.observe(el);
      this.pxWidth.set(el.clientWidth);
      destroy.onDestroy(() => watch.disconnect());
    });
    // Something selected opens the panel on it, its extras folded away.
    effect(() => {
      const ref = this.selected();
      untracked(() => {
        this.more.set(false);
        this.sightTarget.set('');
        if (ref) this.sheetOpen.set(true);
      });
    });
    // While placing or joining, the map is cleared to tap on.
    effect(() => {
      if (this.placing() || this.connecting()) {
        untracked(() => {
          if (this.isPhone()) this.sheetOpen.set(false);
        });
      }
    });
    // A message shows over the map for a few seconds, then goes.
    effect((onCleanup) => {
      if (!this.message()) return;
      const timer = setTimeout(() => this.message.set(''), 6000);
      onCleanup(() => clearTimeout(timer));
    });
  }

  private isPhone(): boolean {
    return isPhoneWidth();
  }

  /** The map fills the screen below where it starts on the page. */
  private measureTop(): void {
    const el = this.wrap()?.nativeElement;
    if (!el) return;
    const top = `${Math.round(el.getBoundingClientRect().top + window.scrollY)}px`;
    const style = this.host.nativeElement.style;
    if (style.getPropertyValue('--map-top') !== top) {
      style.setProperty('--map-top', top);
    }
  }

  protected closeSheet(): void {
    this.sheetOpen.set(!this.isPhone());
    this.selected.set(null);
    this.connecting.set(false);
  }

  /** Where each thing is now, a drag in progress included. */
  private readonly palmAt = computed(() => {
    const m = this.move();
    const out = new Map<string, PlanPoint>();
    for (const p of this.store.palms()) {
      if (m?.ref.type === 'palm' && m.ref.id === p.id) out.set(p.id, m.at);
      else if (p.at) out.set(p.id, p.at);
    }
    return out;
  });
  private readonly elementAt = computed(() => {
    const m = this.move();
    const out = new Map<string, PlanPoint>();
    for (const e of this.store.elements()) {
      if (m?.ref.type === 'element' && m.ref.id === e.id) out.set(e.id, m.at);
      else if (e.at) {
        // A line that starts at a tower moves with it.
        const dragged =
          m?.ref.type === 'element' &&
          m.ref.id !== e.id &&
          distanceBetween(m.from, e.at) < 0.3;
        out.set(e.id, dragged ? m.at : e.at);
      }
    }
    return out;
  });

  protected readonly palms = computed(() => {
    const at = this.palmAt();
    const states = this.store.palmStates();
    return this.store
      .palms()
      .filter((p) => at.has(p.id))
      .map((p) => ({
        palm: p,
        at: at.get(p.id) as PlanPoint,
        signed: states.get(p.id) === 'signed',
      }));
  });
  protected readonly unplaced = computed(() =>
    this.store.palms().filter((p) => !this.palmAt().has(p.id)),
  );
  protected readonly gps = computed(() => gpsLayout(this.store.palms()));
  /** How the plan sits on the map: from the saved places, not a drag. */
  protected readonly geo = computed(() =>
    planGeo(this.store.palms(), this.store.elements()),
  );

  /** OpenStreetMap's tiles under the part of the plan on screen. */
  protected readonly tiles = computed(() => {
    const geo = this.geo();
    const px = this.pxWidth();
    if (!geo || !this.mapOn() || px <= 0) return [];
    const b = this.box();
    const ratio = Math.min(globalThis.devicePixelRatio || 1, 2);
    const src = this.layerTiles();
    if (!src) return [];
    const z = Math.min(tileZoom(b.w / px / ratio, geo.anchor.lat), src.maxZoom);
    // The part of the plan on screen: the box's corners, turned back.
    const area = planBounds(this.corners());
    if (!area) return [];
    return mapTiles(geo, area, z, 120).map((t) => ({
      key: `${src.url}/${t.z}/${t.x}/${t.y}`,
      href: `${src.url}/${t.z}/${t.x}/${t.y}.png`,
      x: t.nw.x,
      y: -t.nw.y,
      w: t.se.x - t.nw.x,
      h: t.nw.y - t.se.y,
    }));
  });

  /** The palms where they are now, a drag included. */
  private readonly palmMap = computed(() => {
    const palmAt = this.palmAt();
    return new Map<string, Palm>(
      this.store
        .palms()
        .map((p) => [p.id, { ...p, at: palmAt.get(p.id) ?? null }]),
    );
  });

  /** Where each tower and platform stands now: lines start and end there. */
  private readonly spots = computed(() => {
    const elementAt = this.elementAt();
    return spotPlaces(
      this.store
        .elements()
        .map((e) => ({ ...e, at: elementAt.get(e.id) ?? null })),
      this.palmMap(),
    );
  });

  /** Each game: its line on the plan, or its spot. */
  protected readonly games = computed(() => {
    const u = this.unit();
    const elementAt = this.elementAt();
    const palms = this.palmMap();
    const spots = this.spots();
    const drag = this.cornerDrag();
    const sel = this.selected();
    return this.store.elements().flatMap((original) => {
      // A fence corner being dragged shows where it is going.
      const e =
        drag?.at && sel?.type === 'element' && sel.id === original.id
          ? moveCorner(original, drag.index, drag.at)
          : original;
      const at =
        e !== original ? (e.at ?? null) : (elementAt.get(e.id) ?? null);
      const path = elementPath({ ...e, at }, palms, spots);
      if (path.points.length === 0) return [];
      const line =
        (LINE_KINDS.has(e.kind) || e.kind === 'fence') &&
        path.points.length > 1;
      // A wall on a tower is drawn beside it, on its side, and moves with
      // it.
      const onTower = e.kind === 'climbing-wall' && !at && !!e.fromId;
      const o = onTower
        ? faceOffset(e.wall?.face ?? 's', Math.max(WALL_PLAN_GAP_M, u * 4.6))
        : null;
      const spot = o
        ? { x: path.points[0].x + o.x, y: path.points[0].y + o.y }
        : path.points[0];
      return [
        {
          element: e,
          at,
          points: path.points,
          complete: path.complete,
          line,
          length: line ? pathLength(path.points) : null,
          spot,
          // A building or gate drawn to its size, turned; its door marked.
          outline: line ? null : shapeOutline(e, spot),
          front: line ? null : frontOf(e, spot),
        },
      ];
    });
  });

  /**
   * Paintball fields and houses, drawn to scale where they stand: the
   * outline with its buffer, the playing area or plot, and each wall and
   * piece. They follow a drag, and turn with the field.
   */
  protected readonly layouts = computed(() => {
    const at = this.elementAt();
    return this.store.elements().flatMap((e) => {
      if (!LAYOUT_KINDS.has(e.kind)) return [];
      const p = at.get(e.id);
      if (!p) return [];
      const f = layoutOf(e);
      const toPlan = (c: PlanPoint) => fieldToPlan(f, p, c);
      return [
        {
          id: e.id,
          house: f.use === 'house',
          outer: f.bufferM > 0 ? fieldOutline(f, p) : null,
          area: fieldOutline({ ...f, bufferM: 0 }, p),
          pieces: f.pieces.map((piece) => ({
            id: piece.id,
            wall: isWall(piece.kind),
            team: piece.team,
            points: footprint(piece).map(toPlan),
          })),
        },
      ];
    });
  });

  /**
   * The open-air cinemas to scale: the screen along the back and every
   * chair in its row, turned with the cinema and following a drag.
   */
  protected readonly cinemas = computed(() => {
    const at = this.elementAt();
    return this.store.elements().flatMap((e) => {
      if (e.kind !== 'cinema') return [];
      const p = at.get(e.id);
      const layout = cinemaLayout(e);
      if (!p || !layout) return [];
      const toPlan = (c: { x: number; y: number }) => cinemaToPlan(e, p, c);
      const h = CHAIR_M / 2;
      const { x0, x1, y } = layout.screen;
      return [
        {
          id: e.id,
          fits: layout.fits,
          screen: [toPlan({ x: x0, y }), toPlan({ x: x1, y })] as const,
          chairs: layout.chairs.map((c) => ({
            label: c.label,
            points: [
              { x: c.x - h, y: c.y - h },
              { x: c.x + h, y: c.y - h },
              { x: c.x + h, y: c.y + h },
              { x: c.x - h, y: c.y + h },
            ].map(toPlan),
          })),
        },
      ];
    });
  });

  /** Everything, turned as on screen: the box is in screen axes. */
  private readonly fit = computed<Box>(() => {
    const turn = this.turn();
    const b = planBounds(
      [
        ...this.palmAt().values(),
        ...this.elementAt().values(),
        ...this.layouts().flatMap((l) => l.outer ?? l.area),
      ].map((p) => toScreenAxes(p, turn)),
    ) ?? { minX: 0, minY: 0, maxX: 0, maxY: 0 };
    let w = b.maxX - b.minX + 2 * MARGIN_M;
    let h = b.maxY - b.minY + 2 * MARGIN_M;
    const cx = (b.minX + b.maxX) / 2;
    const cy = (b.minY + b.maxY) / 2;
    w = Math.max(w, MIN_SPAN_M);
    h = Math.max(h, MIN_SPAN_M * 0.75);
    return { x: cx - w / 2, y: cy - h / 2, w, h };
  });
  protected readonly box = computed(() => this.view() ?? this.fit());
  /** The box's corners on the plan (turned back), for the map and grid. */
  private readonly corners = computed(() => {
    const b = this.box();
    const t = this.turn();
    return [
      { x: b.x, y: b.y },
      { x: b.x + b.w, y: b.y },
      { x: b.x, y: b.y + b.h },
      { x: b.x + b.w, y: b.y + b.h },
    ].map((c) => fromScreenAxes(c, t));
  });
  /** Turns the plan's content on screen. */
  protected readonly turnTransform = computed(() => `rotate(${this.turn()})`);
  protected readonly viewBox = computed(() => {
    const b = this.box();
    return `${b.x} ${b.y} ${b.w} ${b.h}`;
  });
  /** Sizes that stay the same on screen whatever the zoom. */
  protected readonly unit = computed(
    () => Math.max(this.box().w, this.box().h) / 100,
  );
  /** Grid lines every 5 or 10 m, by zoom. */
  protected readonly grid = computed(() => {
    const b = this.box();
    const step = Math.max(b.w, b.h) > 120 ? 10 : 5;
    const xs: number[] = [];
    const ys: number[] = [];
    // The turned box's area on the plan (in drawing axes, y down), with
    // room to pan before the next redraw.
    const a = planBounds(this.corners()) ?? {
      minX: 0,
      minY: 0,
      maxX: 0,
      maxY: 0,
    };
    const pad = Math.max(b.w, b.h);
    const x0 = Math.floor((a.minX - pad) / step) * step;
    const x1 = a.maxX + pad;
    const y0 = Math.floor((-a.maxY - pad) / step) * step;
    const y1 = -a.minY + pad;
    for (let x = x0; x <= x1; x += step) xs.push(x);
    for (let y = y0; y <= y1; y += step) ys.push(y);
    return { xs, ys, step, x0, x1, y0, y1 };
  });

  protected readonly selectedPalm = computed(() => {
    const s = this.selected();
    return s?.type === 'palm'
      ? (this.store.state().palms.get(s.id) ?? null)
      : null;
  });
  protected readonly selectedGame = computed(() => {
    const s = this.selected();
    if (s?.type !== 'element') return null;
    const element = this.store.state().elements.get(s.id);
    if (!element) return null;
    const drawn = this.games().find((g) => g.element.id === s.id);
    return {
      element,
      drawn: drawn ?? null,
      line: LINE_KINDS.has(element.kind),
      fence: element.kind === 'fence',
    };
  });
  /** Where the selected line could go next, nearest first. */
  protected readonly ends = computed<readonly LineEnd[]>(() => {
    const g = this.selectedGame();
    if (!g?.line) return [];
    return lineEnds(
      g.element,
      this.palmMap(),
      this.spots(),
      this.store.state().elements,
    );
  });

  /** The selected fence's corners on the map, while it isn't drawn on. */
  protected readonly cornerHandles = computed(() => {
    const g = this.selectedGame();
    if (!g?.fence || this.connecting()) return [];
    const drag = this.cornerDrag();
    const e = drag?.at ? moveCorner(g.element, drag.index, drag.at) : g.element;
    return fenceCorners(e);
  });

  /** The selected fence: its length all round, and the area it closes. */
  protected readonly fenceSize = computed(() => {
    const g = this.selectedGame();
    if (!g?.fence) return null;
    const corners = fenceCorners(g.element);
    return {
      corners: corners.length,
      lengthM: g.drawn?.length ?? 0,
      areaM2: g.element.closed ? polygonArea(corners) : null,
      // How big it would be if it were closed.
      wouldEncloseM2: g.element.closed ? null : polygonArea(corners),
    };
  });

  /** What a fence can go with: every element but fences. */
  protected readonly fenceTargets = computed(() =>
    this.store
      .elements()
      .filter((e) => e.kind !== 'fence')
      .sort((a, b) => a.code.localeCompare(b.code)),
  );

  /** Palms and elements whose place disagrees with their GPS fix. */
  protected readonly offGps = computed(() =>
    offFromGps(this.store.palms(), this.store.elements()).slice(0, 6),
  );

  protected offCode(o: { id: string; type: 'palm' | 'element' }): string {
    return o.type === 'palm'
      ? this.palmCode(o.id)
      : (this.store.state().elements.get(o.id)?.code ?? '?');
  }

  protected async setClosed(e: CourseElement, closed: boolean): Promise<void> {
    await this.put('element.saved', { ...e, closed });
    const t = this.i18n.t().plan;
    this.message.set(closed ? t.fenceClosed(e.code) : t.fenceOpened(e.code));
  }

  protected async setFor(e: CourseElement, forId: string): Promise<void> {
    await this.put('element.saved', { ...e, forId: forId || null });
  }

  /** Stops drawing, and shows what was drawn. */
  protected finishDrawing(): void {
    this.connecting.set(false);
    this.cursor.set(null);
    if (this.selected()) this.sheetOpen.set(true);
  }

  /** Draws on from the fence's last corner. */
  protected continueFence(): void {
    this.corner.set(null);
    this.message.set(this.i18n.t().plan.fenceTap);
    this.connecting.set(true);
  }

  /** Starts dragging a fence corner; a tap without a drag picks it. */
  protected cornerDown(event: PointerEvent, index: number): void {
    if (event.button !== 0) return;
    event.stopPropagation();
    this.svg()?.nativeElement.setPointerCapture(event.pointerId);
    this.freeze();
    this.corner.set(index);
    this.cornerDrag.set({ pointerId: event.pointerId, index, at: null });
  }

  protected async removePicked(e: CourseElement): Promise<void> {
    const i = this.corner();
    if (i === null) return;
    this.corner.set(null);
    await this.put('element.saved', removeCornerAt(e, i));
  }

  /** A new corner halfway to the next one, to drag where it goes. */
  protected async splitAfter(e: CourseElement): Promise<void> {
    const i = this.corner();
    const all = fenceCorners(e);
    if (i === null || all.length < 2) return;
    const a = all[i];
    const b = all[(i + 1) % all.length];
    if (i === all.length - 1 && !e.closed) return;
    const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    await this.put('element.saved', insertCorner(e, i, mid));
    this.corner.set(i + 1);
  }

  /** The picked corner where the phone stands. */
  protected async pickedHere(e: CourseElement): Promise<void> {
    const i = this.corner();
    if (i === null) return;
    const fix = await this.fix();
    if (!fix) return;
    const geo = this.geo();
    if (!geo) {
      this.message.set(this.i18n.t().plan.gpsNeedsTie);
      return;
    }
    const fresh = this.store.state().elements.get(e.id) ?? e;
    await this.put('element.saved', moveCorner(fresh, i, toPlan(geo, fix)));
    this.message.set(
      this.i18n.t().plan.cornerMoved(i + 1, this.i18n.n(fix.accuracyM, 0)),
    );
  }

  /** The selected line's last point: where the end handle sits. */
  protected readonly lineTip = computed(() => {
    const g = this.selectedGame();
    return g?.line || g?.fence ? (g.drawn?.points.at(-1) ?? null) : null;
  });

  /**
   * While a line is run on: from its tip to the end under the pointer
   * (snapped), or to the pointer, with the length.
   */
  protected readonly preview = computed(() => {
    const from = this.lineTip();
    const cursor = this.cursor();
    if (!this.connecting() || !from || !cursor) return null;
    const target = this.endNear(cursor);
    const to = target?.at ?? cursor;
    return {
      from,
      to,
      target,
      lengthM: distanceBetween(from, to),
    };
  });

  /** A suggested end within snapping distance of a point. */
  private endNear(p: PlanPoint): LineEnd | null {
    const g = this.selectedGame();
    if (!g?.line) return null;
    const all = lineEnds(
      g.element,
      this.palmMap(),
      this.spots(),
      this.store.state().elements,
      Number.POSITIVE_INFINITY,
    );
    let best: LineEnd | null = null;
    let bestD = Math.max(SNAP_M, this.unit() * 4);
    for (const e of all) {
      const d = distanceBetween(e.at, p);
      if (d <= bestD) {
        best = e;
        bestD = d;
      }
    }
    return best;
  }

  protected endCode(e: LineEnd): string {
    return e.type === 'palm'
      ? this.palmCode(e.id)
      : (this.store.state().elements.get(e.id)?.code ?? '?');
  }

  /** Runs the selected line on to an end. */
  protected async connectTo(to: {
    readonly type: 'palm' | 'element';
    readonly id: string;
  }): Promise<void> {
    const g = this.selectedGame();
    this.connecting.set(false);
    this.cursor.set(null);
    if (!g?.line) return;
    const next = connectLine(g.element, to);
    if (!next) return;
    await this.put('element.saved', next);
    const code =
      to.type === 'palm'
        ? this.palmCode(to.id)
        : (this.store.state().elements.get(to.id)?.code ?? '');
    this.message.set(this.i18n.t().plan.connected(g.element.code, code));
  }

  /** Starts dragging the selected line's end to where it goes. */
  protected tipDown(event: PointerEvent): void {
    if (event.button !== 0) return;
    event.stopPropagation();
    this.svg()?.nativeElement.setPointerCapture(event.pointerId);
    this.freeze();
    this.endDrag = event.pointerId;
    this.connecting.set(true);
    this.cursor.set(this.toPlan(event.clientX, event.clientY));
  }

  /** Where a sighting is taken from: the selected thing, if it's placed. */
  protected readonly sightFrom = computed(() => {
    const s = this.selected();
    if (!s) return null;
    const at =
      s.type === 'palm' ? this.palmAt().get(s.id) : this.elementAt().get(s.id);
    return at ?? null;
  });

  // ------------------------------------------------------- labels --

  protected palmRef(id: string): Ref {
    return { type: 'palm', id };
  }

  protected elementRef(id: string): Ref {
    return { type: 'element', id };
  }

  protected kindDrop(kind: ElementKind): Drop {
    return { type: 'kind', kind };
  }

  protected palmDrop(id: string): Drop {
    return { type: 'palm', id };
  }

  /** A tower or platform by its code and kind. */
  protected endName(id: string): string {
    const o = this.store.state().elements.get(id);
    return o ? `${o.code} · ${this.kindName(o.kind)}` : '?';
  }

  /** What a line starts at: the tower on its spot, or the spot itself. */
  protected startName(e: CourseElement): string {
    if (e.fromId) return this.endName(e.fromId);
    const at = e.at;
    if (!at) return '';
    const host = this.store
      .elements()
      .find(
        (o) =>
          o.id !== e.id &&
          !LINE_KINDS.has(o.kind) &&
          o.at &&
          distanceBetween(o.at, at) < 0.3,
      );
    return host
      ? `${host.code} · ${this.kindName(host.kind)}`
      : `${this.i18n.n(at.x, 1)}, ${this.i18n.n(at.y, 1)} m`;
  }

  protected kindName(kind: ElementKind): string {
    return this.i18n.t().elements.kinds[kind];
  }

  protected palmCode(id: string): string {
    return this.store.state().palms.get(id)?.code ?? '?';
  }

  protected readonly newPalmDrop: Drop = { type: 'new-palm' };

  protected dropLabel(drop: Drop): string {
    switch (drop.type) {
      case 'kind':
        return this.kindName(drop.kind);
      case 'palm':
        return this.palmCode(drop.id);
      default:
        return this.i18n.t().plan.newPalm;
    }
  }

  protected points(list: readonly PlanPoint[]): string {
    return list.map((p) => `${p.x},${-p.y}`).join(' ');
  }

  protected mid(list: readonly PlanPoint[]): PlanPoint {
    if (list.length === 2) {
      return { x: (list[0].x + list[1].x) / 2, y: (list[0].y + list[1].y) / 2 };
    }
    return list[Math.floor(list.length / 2)];
  }

  /** An arrowhead at a line's end, pointing along its last leg. */
  protected arrow(list: readonly PlanPoint[]): string {
    const a = list[list.length - 2];
    const b = list[list.length - 1];
    const u = this.unit();
    const angle = Math.atan2(-(b.y - a.y), b.x - a.x);
    const size = 2.2 * u;
    // Stop at the trunk's edge, not its centre.
    const tip = {
      x: b.x - Math.cos(angle) * 1.6 * u,
      y: -b.y - Math.sin(angle) * 1.6 * u,
    };
    const left = {
      x: tip.x - size * Math.cos(angle - 0.45),
      y: tip.y - size * Math.sin(angle - 0.45),
    };
    const right = {
      x: tip.x - size * Math.cos(angle + 0.45),
      y: tip.y - size * Math.sin(angle + 0.45),
    };
    return `${left.x},${left.y} ${tip.x},${tip.y} ${right.x},${right.y}`;
  }

  // ------------------------------------------------- coordinates --

  /** A screen point on the plan, in metres (y north). */
  private toPlan(clientX: number, clientY: number): PlanPoint | null {
    const v = this.toView(clientX, clientY);
    return v ? fromScreenAxes(v, this.turn()) : null;
  }

  /** A screen point in the map's own axes (turned, y down), m. */
  private toView(clientX: number, clientY: number): PlanPoint | null {
    const svg = this.svg()?.nativeElement;
    const ctm = svg?.getScreenCTM();
    if (!svg || !ctm) return null;
    const p = new DOMPoint(clientX, clientY).matrixTransform(ctm.inverse());
    return { x: p.x, y: p.y };
  }

  private overMap(clientX: number, clientY: number): boolean {
    const svg = this.svg()?.nativeElement;
    const r = svg?.getBoundingClientRect();
    // The panel lies over part of the map: dropping on it isn't on the map.
    const under = globalThis.document?.elementFromPoint?.(clientX, clientY);
    if (under && svg && !svg.contains(under)) return false;
    return (
      !!r &&
      clientX >= r.left &&
      clientX <= r.right &&
      clientY >= r.top &&
      clientY <= r.bottom
    );
  }

  // ---------------------------------------------------- the tray --

  protected trayDown(event: PointerEvent, drop: Drop): void {
    if (event.button !== 0) return;
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    this.ghost.set({
      drop,
      label: this.dropLabel(drop),
      x: event.clientX,
      y: event.clientY,
      startX: event.clientX,
      startY: event.clientY,
      dragging: false,
    });
  }

  /**
   * A drag starts only when the finger goes mostly up or down, towards
   * the map: a sideways swipe scrolls the row (the browser takes it, as
   * the chips allow panning sideways) and never picks anything up.
   */
  protected trayMove(event: PointerEvent): void {
    const g = this.ghost();
    if (!g) return;
    if (!g.dragging) {
      const dx = event.clientX - g.startX;
      const dy = event.clientY - g.startY;
      if (Math.hypot(dx, dy) < TAP_PX * 2) return;
      if (Math.abs(dx) > Math.abs(dy)) {
        this.ghost.set(null);
        return;
      }
    }
    this.ghost.set({
      ...g,
      x: event.clientX,
      y: event.clientY,
      dragging: true,
    });
  }

  protected async trayUp(event: PointerEvent): Promise<void> {
    const g = this.ghost();
    this.ghost.set(null);
    if (!g) return;
    const moved = Math.hypot(
      event.clientX - g.startX,
      event.clientY - g.startY,
    );
    if (!g.dragging && moved < TAP_PX * 2) {
      // A tap arms it: the next tap on the map places it.
      this.placing.set(this.sameDrop(this.placing(), g.drop) ? null : g.drop);
      this.connecting.set(false);
      return;
    }
    if (!g.dragging || !this.overMap(event.clientX, event.clientY)) return;
    const at = this.toPlan(event.clientX, event.clientY);
    if (at) await this.place(g.drop, at);
  }

  protected trayCancel(): void {
    this.ghost.set(null);
  }

  private sameDrop(a: Drop | null, b: Drop): boolean {
    if (!a || a.type !== b.type) return false;
    if (a.type === 'kind') return a.kind === (b as { kind: ElementKind }).kind;
    if (a.type === 'palm') return a.id === (b as { id: string }).id;
    return true;
  }

  protected isArmed(drop: Drop): boolean {
    return this.sameDrop(this.placing(), drop);
  }

  /**
   * Puts a palm or a new game on the plan where it was dropped. A GPS
   * place is kept as it is (it isn't moved off what's there) and saved
   * with its fix.
   */
  private async place(
    drop: Drop,
    point: PlanPoint,
    fix: { lat: number; lon: number } | null = null,
  ): Promise<void> {
    await this.act('', () => this.placeNow(drop, point, fix));
  }

  private async placeNow(
    drop: Drop,
    point: PlanPoint,
    fix: { lat: number; lon: number } | null,
  ): Promise<void> {
    this.placing.set(null);
    const at = roundPoint(point);
    const keep = !!fix;
    if (drop.type === 'new-palm') {
      const clear = keep ? at : this.clearOf(at, null);
      const palm = blankPalm(
        crypto.randomUUID(),
        nextPalmCode(this.store.palms()),
        { at: clear, lat: fix?.lat ?? null, lon: fix?.lon ?? null },
      );
      await this.put('palm.saved', palm);
      this.selected.set({ type: 'palm', id: palm.id });
      this.message.set(
        this.i18n.t().plan.palmAdded(palm.code) + this.shifted(at, clear),
      );
      return;
    }
    if (drop.type === 'palm') {
      const palm = this.store.state().palms.get(drop.id);
      if (!palm) return;
      const clear = keep ? at : this.clearOf(at, palm.id);
      await this.put('palm.saved', {
        ...palm,
        at: clear,
        ...(fix ? { lat: fix.lat, lon: fix.lon } : {}),
      });
      this.selected.set({ type: 'palm', id: palm.id });
      this.message.set(this.i18n.t().plan.moved + this.shifted(at, clear));
      return;
    }
    const kind = drop.kind;
    const site = SITE_KINDS.has(kind);
    const palm = site
      ? null
      : (nearest(at, this.palms(), SNAP_M)?.palm ?? null);
    const tower = site
      ? null
      : nearest(
          at,
          [...this.spots()].map(([id, p]) => ({ id, at: p })),
          SNAP_M,
        );
    const line = LINE_KINDS.has(kind);
    const wall = kind === 'climbing-wall';
    // A climbing wall dropped on a tower goes on its side, and moves with
    // it; anywhere else it stands on its own.
    const mount =
      wall && tower ? this.store.state().elements.get(tower.id) : undefined;
    const onTower = !!mount && WALL_MOUNT_KINDS.has(mount.kind);
    // A line starts at the palm or tower it's dropped on; a platform goes
    // round the palm it's dropped on.
    const onPalm = palm && (line || kind === 'platform');
    const free = !onPalm && !(line && tower) && !onTower;
    // Anything standing on its own keeps clear of what's already there.
    const spot = free && !keep ? this.clearOf(at, null) : at;
    const element: CourseElement = {
      id: crypto.randomUUID(),
      code: nextCode(kind, this.store.elements()),
      name: '',
      kind,
      stage: 'planned',
      palmIds: onPalm ? [palm.id] : [],
      // A line from a tower starts at it, and moves with it.
      at: free ? spot : null,
      fromId: !onPalm && (line || onTower) && tower ? tower.id : null,
      toId: null,
      ...(fix && free ? { lat: fix.lat, lon: fix.lon } : {}),
      ...(kind === 'fence' ? { corners: [] } : {}),
      ...(wall ? { wall: defaultWall() } : {}),
      ...(kind === 'paintball-field'
        ? { field: fieldFromTemplate('empty') }
        : {}),
      ...(kind === 'house' ? { field: houseFromTemplate('house-empty') } : {}),
      plan: [],
      note: '',
      photoIds: [],
    };
    await this.put('element.saved', element);
    this.selected.set({ type: 'element', id: element.id });
    // A new line goes on to its end palm: the next palm tapped; a new
    // fence to its corners.
    this.connecting.set(line || kind === 'fence');
    this.message.set(
      this.i18n.t().plan.created(element.code) +
        (free ? this.shifted(at, spot) : ''),
    );
  }

  /** Where something can go near `want` without covering anything else. */
  private clearOf(want: PlanPoint, self: string | null): PlanPoint {
    const taken: PlanPoint[] = [];
    for (const [id, p] of this.palmAt()) if (id !== self) taken.push(p);
    for (const [id, p] of this.elementAt()) if (id !== self) taken.push(p);
    return roundPoint(freeSpot(want, taken, this.unit() * 5.6));
  }

  /** Says so when something was set beside where it was dropped. */
  private shifted(want: PlanPoint, got: PlanPoint): string {
    return distanceBetween(want, got) > 0.01
      ? ' ' + this.i18n.t().plan.shifted
      : '';
  }

  protected async placeFromGps(): Promise<void> {
    for (const [id, at] of this.gps()) {
      const palm = this.store.state().palms.get(id);
      if (palm) {
        await this.put('palm.saved', { ...palm, at: roundPoint(at) });
      }
    }
    this.view.set(null);
  }

  // ------------------------------------------------- on the map --

  protected itemDown(
    event: PointerEvent,
    ref: Ref,
    draggable = true,
    spot?: PlanPoint,
  ): void {
    if (event.button !== 0 || this.pointers.size > 0) return;
    event.stopPropagation();
    // A line is tapped, not dragged (its ends have handles). A game drawn
    // at its palm or tower is dragged from where it is drawn.
    const from = !draggable
      ? undefined
      : ref.type === 'palm'
        ? this.palmAt().get(ref.id)
        : (this.elementAt().get(ref.id) ?? spot);
    const svg = this.svg()?.nativeElement;
    svg?.setPointerCapture(event.pointerId);
    this.freeze();
    this.move.set({
      ref,
      from: from ?? { x: Number.NaN, y: Number.NaN },
      at: from ?? { x: Number.NaN, y: Number.NaN },
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      moved: false,
      armed: this.isSelected(ref) && this.store.canManage(),
    });
  }

  protected mapDown(event: PointerEvent): void {
    if (this.move()) return;
    this.svg()?.nativeElement.setPointerCapture(event.pointerId);
    this.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    this.startGesture();
  }

  protected mapMove(event: PointerEvent): void {
    const cd = this.cornerDrag();
    if (cd && cd.pointerId === event.pointerId) {
      const at = this.toPlan(event.clientX, event.clientY);
      if (at) this.cornerDrag.set({ ...cd, at });
      return;
    }
    if (
      this.connecting() &&
      (this.endDrag === null || this.endDrag === event.pointerId)
    ) {
      this.cursor.set(this.toPlan(event.clientX, event.clientY));
      if (this.endDrag !== null) return;
    }
    const m = this.move();
    if (m && m.pointerId === event.pointerId) {
      const far =
        m.moved ||
        Math.hypot(event.clientX - m.startX, event.clientY - m.startY) >=
          TAP_PX;
      if (!far) return;
      if (!m.armed || Number.isNaN(m.from.x)) {
        // Not selected (or a line, tapped not dragged): the drag pans.
        this.move.set(null);
        this.pointers.set(event.pointerId, { x: m.startX, y: m.startY });
        this.startGesture();
        this.pointers.set(event.pointerId, {
          x: event.clientX,
          y: event.clientY,
        });
        this.applyGesture();
        return;
      }
      const at = this.toPlan(event.clientX, event.clientY);
      if (at) this.move.set({ ...m, at, moved: true });
      return;
    }
    if (!this.pointers.has(event.pointerId) || !this.gesture) return;
    this.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    this.applyGesture();
  }

  protected async mapUp(event: PointerEvent): Promise<void> {
    const cd = this.cornerDrag();
    if (cd && cd.pointerId === event.pointerId) {
      this.cornerDrag.set(null);
      const g = this.selectedGame();
      const e = g ? this.store.state().elements.get(g.element.id) : null;
      const before = e ? fenceCorners(e)[cd.index] : null;
      // A real drag moves the corner; a tap only picks it.
      if (e && cd.at && before && distanceBetween(before, cd.at) > 0.2) {
        await this.put('element.saved', moveCorner(e, cd.index, cd.at));
      }
      return;
    }
    if (this.endDrag === event.pointerId) {
      this.endDrag = null;
      const here = this.toPlan(event.clientX, event.clientY);
      if (this.selectedGame()?.fence) {
        if (here) await this.cornerAt(here);
        return;
      }
      const target = here ? this.endNear(here) : null;
      if (target) await this.connectTo(target);
      else {
        // Let go away from any end: stay in "tap where it goes".
        this.cursor.set(null);
        this.message.set(this.i18n.t().plan.pickPalm);
      }
      return;
    }
    const m = this.move();
    if (m && m.pointerId === event.pointerId) {
      this.move.set(null);
      if (m.moved) await this.commitMove(m);
      else if (
        this.connecting() &&
        this.selectedGame()?.fence &&
        m.ref.id === this.selectedGame()?.element.id
      ) {
        // A tap on the fence being drawn: a corner there, not a selection.
        const here = this.toPlan(event.clientX, event.clientY);
        if (here) await this.cornerAt(here);
      } else await this.tap(m.ref);
      return;
    }
    if (!this.pointers.has(event.pointerId)) return;
    const start = this.gesture?.points.get(event.pointerId);
    this.pointers.delete(event.pointerId);
    if (this.pointers.size > 0) {
      this.startGesture();
      return;
    }
    this.gesture = null;
    const wasTurning = this.turning;
    this.turning = false;
    if (wasTurning) return;
    // A tap on the empty map places what's armed, or clears the selection.
    const here = this.toPlan(event.clientX, event.clientY);
    const still =
      start && here && distanceBetween(start, here) < this.unit() * 1.5;
    if (!still || !here) return;
    const armed = this.placing();
    if (armed) await this.place(armed, here);
    else if (this.connecting() && this.selectedGame()?.fence) {
      await this.cornerAt(here);
    } else if (!this.connecting()) {
      this.selected.set(null);
      if (this.isPhone()) this.sheetOpen.set(false);
    }
  }

  protected mapCancel(event: PointerEvent): void {
    if (this.cornerDrag()?.pointerId === event.pointerId) {
      this.cornerDrag.set(null);
    }
    if (this.endDrag === event.pointerId) {
      this.endDrag = null;
      this.connecting.set(false);
      this.cursor.set(null);
    }
    if (this.move()?.pointerId === event.pointerId) this.move.set(null);
    this.pointers.delete(event.pointerId);
    if (this.pointers.size === 0) {
      this.gesture = null;
      this.turning = false;
    }
  }

  protected wheel(event: WheelEvent): void {
    event.preventDefault();
    const at = this.toView(event.clientX, event.clientY);
    if (at) this.zoomAt(event.deltaY > 0 ? 1.2 : 1 / 1.2, at);
  }

  /** Keeps the view still while something moves, so nothing jumps. */
  private freeze(): void {
    if (!this.view()) this.view.set(this.fit());
  }

  private startGesture(): void {
    this.freeze();
    const points = new Map<number, PlanPoint>();
    for (const [id, p] of this.pointers) {
      const at = this.toPlan(p.x, p.y);
      if (at) points.set(id, at);
    }
    const ids = [...points.keys()];
    const [a, b] = ids.map((id) => this.pointers.get(id));
    this.gesture = {
      box: this.box(),
      points,
      turn: this.turn(),
      angle: a && b ? Math.atan2(b.y - a.y, b.x - a.x) : null,
    };
  }

  /**
   * Pan with one finger, pinch and turn with two: the plan points first
   * touched stay under the fingers. A turn starts only past 12°, so a pinch
   * doesn't twist the plan.
   */
  private applyGesture(): void {
    const g = this.gesture;
    const svg = this.svg()?.nativeElement;
    if (!g || !svg) return;
    const ids = [...this.pointers.keys()].filter((id) => g.points.has(id));
    if (ids.length === 0) return;
    // Screen pixels per metre in the box the gesture started with.
    const r = svg.getBoundingClientRect();
    const scale = Math.min(r.width / g.box.w, r.height / g.box.h);
    const ox = r.left + (r.width - g.box.w * scale) / 2;
    const oy = r.top + (r.height - g.box.h * scale) / 2;
    const screen = (id: number) =>
      this.pointers.get(id) as { x: number; y: number };
    let zoom = 1;
    if (ids.length >= 2) {
      const [a, b] = ids;
      const was = distanceBetween(
        g.points.get(a) as PlanPoint,
        g.points.get(b) as PlanPoint,
      );
      const now =
        Math.hypot(screen(a).x - screen(b).x, screen(a).y - screen(b).y) /
        scale;
      if (was > 0 && now > 0) zoom = was / now;
      if (g.angle !== null) {
        const angle = Math.atan2(
          screen(b).y - screen(a).y,
          screen(b).x - screen(a).x,
        );
        const turned = normTurn(((angle - g.angle) * 180) / Math.PI);
        if (!this.turning && Math.abs(turned) > 12) {
          // From here the plan follows the fingers, without a jump.
          this.turning = true;
          this.startGesture();
          return;
        }
        if (this.turning) this.turn.set(Math.round(normTurn(g.turn + turned)));
      }
    }
    const w = this.clampSpan(g.box.w * zoom);
    zoom = w / g.box.w;
    const h = g.box.h * zoom;
    // Keep the first finger's plan point under it.
    const id = ids[0];
    const p = toScreenAxes(g.points.get(id) as PlanPoint, this.turn());
    const fx = (screen(id).x - ox) / (g.box.w * scale);
    const fy = (screen(id).y - oy) / (g.box.h * scale);
    this.view.set({ x: p.x - fx * w, y: p.y - fy * h, w, h });
  }

  private clampSpan(w: number): number {
    return Math.min(1000, Math.max(8, w));
  }

  protected zoom(factor: number): void {
    const b = this.box();
    this.zoomAt(factor, { x: b.x + b.w / 2, y: b.y + b.h / 2 });
  }

  /** Zooms about a point in the map's own axes. */
  private zoomAt(factor: number, at: PlanPoint): void {
    const b = this.box();
    const w = this.clampSpan(b.w * factor);
    const k = w / b.w;
    const h = b.h * k;
    this.view.set({
      x: at.x - (at.x - b.x) * k,
      y: at.y - (at.y - b.y) * k,
      w,
      h,
    });
  }

  /** Turns the plan by a step, about the middle of what's on screen. */
  protected turnBy(deg: number): void {
    this.setTurn(this.turn() + deg);
  }

  /** North up again. */
  protected northUp(): void {
    this.setTurn(0);
  }

  private setTurn(deg: number): void {
    const b = this.box();
    const mid = fromScreenAxes(
      { x: b.x + b.w / 2, y: b.y + b.h / 2 },
      this.turn(),
    );
    const next = normTurn(deg);
    this.turn.set(next === -180 ? 180 : next);
    if (!this.view()) return;
    const c = toScreenAxes(mid, this.turn());
    this.view.set({ x: c.x - b.w / 2, y: c.y - b.h / 2, w: b.w, h: b.h });
  }

  /** A label or icon kept upright while the plan is turned. */
  protected upright(x: number, y: number): string {
    const t = this.turn();
    return t ? `rotate(${-t} ${x} ${y})` : '';
  }

  protected showAll(): void {
    this.view.set(null);
  }

  private async commitMove(m: Move, avoid = true): Promise<void> {
    await this.act(this.i18n.t().plan.edits.moved(this.codeOf(m.ref)), () =>
      this.commitMoveNow(m, avoid),
    );
  }

  private async commitMoveNow(m: Move, avoid: boolean): Promise<void> {
    const want = roundPoint(m.at);
    const at = avoid ? this.clearOf(want, m.ref.id) : want;
    if (m.ref.type === 'palm') {
      const palm = this.store.state().palms.get(m.ref.id);
      // A palm with a GPS fix moved on a plan with a map under it: where
      // it was dropped is where it is, so its position follows (the map
      // stays put).
      const geo = this.geo();
      const fix =
        palm && palm.lat !== null && geo ? toLatLon(geo, at) : undefined;
      if (palm) await this.put('palm.saved', { ...palm, at, ...fix });
    } else {
      const element = this.store.state().elements.get(m.ref.id);
      if (!element) return;
      // A wall dropped on a tower is fixed to it; anything that sits on a
      // palm or a tower goes to where it is dropped.
      if (
        (avoid && element.kind === 'climbing-wall') ||
        (!element.at && !LINE_KINDS.has(element.kind))
      ) {
        await this.reattach(element, want);
        return;
      }
      // The lines that start at it come along.
      for (const other of this.store.elements()) {
        if (
          other.id !== element.id &&
          other.at &&
          distanceBetween(other.at, m.from) < 0.3
        ) {
          await this.put('element.saved', { ...other, at });
        }
      }
      const geo = this.geo();
      const fix = element.lat != null && geo ? toLatLon(geo, at) : undefined;
      await this.put('element.saved', { ...element, at, ...fix });
    }
    this.selected.set(m.ref);
    this.message.set(this.i18n.t().plan.moved + this.shifted(want, at));
  }

  /**
   * A game that sits on a palm or a tower, dropped somewhere: on another
   * palm or tower it goes there; a wall dropped away from any tower
   * stands on its own; a platform has to go round a palm, so it stays.
   */
  private async reattach(
    element: CourseElement,
    drop: PlanPoint,
  ): Promise<void> {
    const p = this.i18n.t().plan;
    const elements = this.store.state().elements;
    const palm = nearest(drop, this.palms(), SNAP_M)?.palm ?? null;
    const spot = nearest(
      drop,
      [...this.spots()]
        .filter(([id]) => id !== element.id)
        .map(([id, at]) => ({ id, at })),
      SNAP_M,
    );
    const tower = spot ? elements.get(spot.id) : undefined;
    this.selected.set({ type: 'element', id: element.id });
    if (element.kind === 'climbing-wall') {
      if (tower && WALL_MOUNT_KINDS.has(tower.kind)) {
        if (tower.id !== element.fromId) {
          await this.put(
            'element.saved',
            mountWall(element, { towerId: tower.id }),
          );
        }
        this.message.set(p.onTowerNow(tower.code));
        return;
      }
      const at = this.clearOf(roundPoint(drop), element.id);
      await this.put('element.saved', mountWall(element, { at }));
      this.message.set(p.standsFree + this.shifted(drop, at));
      return;
    }
    if (element.palmIds.length > 1) {
      this.message.set(p.manyPalms);
      return;
    }
    if (palm) {
      if (palm.id !== element.palmIds[0]) {
        await this.put('element.saved', {
          ...element,
          palmIds: [palm.id],
        });
      }
      this.message.set(p.onPalmNow(palm.code));
      return;
    }
    if (element.kind === 'platform') {
      this.message.set(p.needsPalm);
      return;
    }
    const at = this.clearOf(roundPoint(drop), element.id);
    await this.put('element.saved', {
      ...element,
      palmIds: [],
      fromId: null,
      at,
    });
    this.message.set(p.standsFree + this.shifted(drop, at));
  }

  /** Moves the selected palm or game a little, exactly, without dragging. */
  protected async nudgeSelected(dx: number, dy: number): Promise<void> {
    const palm = this.selectedPalm();
    const game = this.selectedGame();
    const ref: Ref | null = palm
      ? { type: 'palm', id: palm.id }
      : game
        ? { type: 'element', id: game.element.id }
        : null;
    const from = palm?.at ?? game?.element.at ?? null;
    if (!ref || !from) return;
    this.freeze();
    // The arrows move it on screen: up is up, however the plan is turned.
    const d = fromScreenAxes({ x: dx, y: -dy }, this.turn());
    await this.commitMove(
      {
        ref,
        from,
        at: nudge(from, d.x, d.y),
        pointerId: -1,
        startX: 0,
        startY: 0,
        moved: true,
        armed: true,
      },
      false,
    );
  }

  /** A game can go until it's handed over: then it's part of the park. */
  protected canDelete(e: CourseElement): boolean {
    return e.stage !== 'handed-over';
  }

  /** Deletes the selected palm, after asking, with an undo. */
  protected async deletePalm(): Promise<void> {
    const palm = this.selectedPalm();
    this.confirmPalm.set(false);
    if (!palm) return;
    const t = this.i18n.t().plan;
    const users = palmUsersOf(palm, this.store.state().elements.values());
    if (users.some((e) => e.stage === 'handed-over')) {
      this.message.set(t.palmHandedOver(palm.code));
      return;
    }
    await this.act(t.edits.deleted(palm.code), async () => {
      for (const e of users)
        await this.put('element.saved', withoutPalm(e, palm.id));
      await this.put('palm.saved', {
        ...palm,
        deletedAt: new Date().toISOString(),
      });
    });
    this.selected.set(null);
    this.more.set(false);
    const text =
      users.length > 0
        ? t.palmDeletedFrom(palm.code, users.length)
        : t.palmDeleted(palm.code);
    this.deletedText.set(text);
    this.message.set(text);
  }

  /** The elements hanging on the selected palm, by their codes. */
  protected readonly palmUsers = computed(() => {
    const palm = this.selectedPalm();
    return palm
      ? this.store
          .elements()
          .filter((e) => e.palmIds.includes(palm.id))
          .map((e) => e.code)
      : [];
  });

  /** Takes the selected game off the plan and the list, with an undo. */
  protected async deleteSelected(): Promise<void> {
    const game = this.selectedGame();
    if (!game || !this.canDelete(game.element)) return;
    const t = this.i18n.t().plan;
    const changed = deleteElement(
      game.element,
      this.store.elements(),
      new Date().toISOString(),
    );
    await this.act(t.edits.deleted(game.element.code), async () => {
      for (const c of changed) await this.put('element.saved', c);
    });
    this.selected.set(null);
    this.more.set(false);
    this.connecting.set(false);
    const text = t.deleted(game.element.code);
    this.deletedText.set(text);
    this.message.set(text);
  }

  // ------------------------------------------------------- undo, redo --

  /** Saves through the step being recorded, or as a step of its own. */
  private put(kind: 'element.saved', data: CourseElement): Promise<void>;
  private put(kind: 'palm.saved', data: Palm): Promise<void>;
  private async put(
    kind: 'element.saved' | 'palm.saved',
    data: CourseElement | Palm,
  ): Promise<void> {
    const save = (s: Saver) =>
      kind === 'element.saved'
        ? s.element(data as CourseElement)
        : s.palm(data as Palm);
    if (this.saver) await save(this.saver);
    else await this.history.track('', save);
  }

  /** Runs an action as one step of the history. */
  private async act(label: string, run: () => Promise<void>): Promise<void> {
    if (this.saver) {
      await run();
      return;
    }
    await this.history.track(label, async (save) => {
      this.saver = save;
      try {
        await run();
      } finally {
        this.saver = null;
      }
    });
  }

  protected async undoStep(): Promise<void> {
    this.said(await this.history.undo(), 'undone');
  }

  protected async redoStep(): Promise<void> {
    this.said(await this.history.redo(), 'redone');
  }

  private said(r: StepOutcome | null, how: 'undone' | 'redone'): void {
    const e = this.i18n.t().plan.edits;
    this.deletedText.set(null);
    if (r)
      this.message.set(
        r.done ? e[how](r.label) : e.changedSince(r.label.replace(/\.$/, '')),
      );
    this.dropMissingSelection();
  }

  private dropMissingSelection(): void {
    const s = this.selected();
    if (!s) return;
    const state = this.store.state();
    const there =
      s.type === 'palm'
        ? !!state.palms.get(s.id) && !state.palms.get(s.id)?.deletedAt
        : !!state.elements.get(s.id) && !state.elements.get(s.id)?.deletedAt;
    if (!there) this.selected.set(null);
  }

  /** Ctrl+Z and Ctrl+Y (⌘ on a Mac), outside a text field. */
  protected onKey(ev: KeyboardEvent): void {
    const k = undoKey(ev);
    if (!k || typingIn(ev.target) || !this.store.canManage()) return;
    ev.preventDefault();
    void (k === 'undo' ? this.undoStep() : this.redoStep());
  }

  /** The code of what a ref names, for an undo step's label. */
  private codeOf(ref: Ref): string {
    const state = this.store.state();
    return (
      (ref.type === 'palm'
        ? state.palms.get(ref.id)?.code
        : state.elements.get(ref.id)?.code) ?? ''
    );
  }

  /** A tap on a palm or game: select it, or join it to the line. */
  protected async select(ref: Ref): Promise<void> {
    await this.tap(ref);
  }

  private async tap(ref: Ref): Promise<void> {
    // Something armed goes where it's tapped, on the palm or the tower.
    const armed = this.placing();
    const spot =
      ref.type === 'palm'
        ? this.palmAt().get(ref.id)
        : this.elementAt().get(ref.id);
    if (armed && spot) {
      await this.place(armed, spot);
      return;
    }
    const game = this.selectedGame();
    if (this.connecting() && game?.fence && spot) {
      // A fence corner on a palm or a gate: where it stands.
      await this.cornerAt(spot);
      return;
    }
    const target = this.store.state().elements.get(ref.id);
    const endsThere =
      ref.type === 'palm' || (!!target && !LINE_KINDS.has(target.kind));
    if (this.connecting() && game?.line && endsThere) {
      // A platform round a palm: the line goes to that palm.
      const to =
        ref.type === 'element' && target && !target.at && target.palmIds[0]
          ? { type: 'palm' as const, id: target.palmIds[0] }
          : { type: ref.type, id: ref.id };
      await this.connectTo(to);
      return;
    }
    this.connecting.set(false);
    this.placing.set(null);
    this.selected.set(ref);
    this.message.set('');
  }

  protected isSelected(ref: Ref): boolean {
    const s = this.selected();
    return !!s && s.type === ref.type && s.id === ref.id;
  }

  // --------------------------------------------- the side panel --

  protected async removeLastPalm(e: CourseElement): Promise<void> {
    await this.put('element.saved', dropLastEnd(e));
  }

  protected readonly turnOf = turnOf;
  protected readonly sizeOf = sizeOf;
  protected readonly sizeLimits = SIZE_LIMITS;
  /** Whether the owner sets this side of its size (`sizeDims`). */
  protected sets(e: CourseElement, dim: SizeDim): boolean {
    return sizeDims(e.kind).includes(dim);
  }

  /** Standing on its own, a game or site thing can be turned to face its path. */
  protected turnable(e: CourseElement): boolean {
    return this.store.canManage() && canTurn(e) && !LAYOUT_KINDS.has(e.kind);
  }

  protected async turnSelected(by: number): Promise<void> {
    const e = this.selectedGame()?.element;
    if (!e || !this.turnable(e)) return;
    await this.act(this.i18n.t().plan.edits.turned(e.code), () =>
      this.put('element.saved', turnElement(e, by)),
    );
  }

  protected async resizeSelected(
    key: 'widthM' | 'depthM' | 'heightM',
    value: number | null,
  ): Promise<void> {
    const e = this.selectedGame()?.element;
    if (!e || value === null || !this.store.canManage()) return;
    const next = resizeElement(e, { [key]: value });
    if (JSON.stringify(next.size) === JSON.stringify(sizeOf(e))) return;
    await this.history.track(
      this.i18n.t().plan.edits.resized(e.code),
      (save) => save.element(next),
      `size:${e.id}:${key}`,
    );
  }

  // The cinema's chairs (`cinema-element.ts`).
  protected readonly seatingOf = seatingOf;
  protected readonly chairCount = chairCount;
  protected readonly seatingLimits = SEATING_LIMITS;

  protected cinemaFits(e: CourseElement): boolean {
    return cinemaLayout(e)?.fits ?? true;
  }

  protected async reseatSelected(
    change: Partial<CinemaSeating>,
  ): Promise<void> {
    const e = this.selectedGame()?.element;
    if (!e || e.kind !== 'cinema' || !this.store.canManage()) return;
    const next = reseatElement(e, change);
    if (JSON.stringify(next.seating) === JSON.stringify(seatingOf(e))) return;
    await this.history.track(
      this.i18n.t().plan.edits.reseated(e.code),
      (save) => save.element(next),
      `seating:${e.id}:${Object.keys(change).join(',')}`,
    );
  }

  protected reseatNumber(
    key: 'aisle' | 'seatM' | 'rowM' | 'firstRowM',
    value: number | null,
  ): Promise<void> {
    return value === null
      ? Promise.resolve()
      : this.reseatSelected({ [key]: value });
  }

  /** More blocks copy the last one; fewer drop from the right. */
  protected setBlockCount(st: CinemaSeating, count: number): Promise<void> {
    const blocks = st.blocks.slice(0, count);
    while (blocks.length < count) blocks.push(blocks.at(-1) ?? 5);
    return this.reseatSelected({ blocks });
  }

  protected setBlockSeats(
    st: CinemaSeating,
    index: number,
    seats: number,
  ): Promise<void> {
    return this.reseatSelected({
      blocks: st.blocks.map((n, i) => (i === index ? seats : n)),
    });
  }

  /** Grows the cinema's ground to hold its chairs, with a metre to spare. */
  protected async fitCinema(): Promise<void> {
    const e = this.selectedGame()?.element;
    const size = e ? fitCinemaSize(e) : null;
    if (!e || !size || !this.store.canManage()) return;
    await this.history.track(this.i18n.t().plan.edits.resized(e.code), (save) =>
      save.element(resizeElement(e, size)),
    );
  }

  protected async unplace(): Promise<void> {
    const palm = this.selectedPalm();
    const game = this.selectedGame();
    if (palm) await this.put('palm.saved', { ...palm, at: null });
    else if (game) {
      await this.put('element.saved', {
        ...game.element,
        at: null,
        palmIds: game.line ? [] : game.element.palmIds,
        fromId: null,
        toId: null,
        ...(game.fence ? { corners: [] } : {}),
      });
    }
    this.selected.set(null);
  }

  /** A new palm where the phone stands, from the GPS. */
  protected async palmHere(): Promise<void> {
    const fix = await this.fix();
    if (!fix) return;
    const at = placeByGps(
      '',
      fix,
      this.store.palms(),
      this.store.elements(),
      null,
    ).at;
    const palm = blankPalm(
      crypto.randomUUID(),
      nextPalmCode(this.store.palms()),
      { at, lat: fix.lat, lon: fix.lon },
    );
    await this.put('palm.saved', {
      ...palm,
      accuracyM: fix.accuracyM,
      fixes: 1,
    });
    this.selected.set({ type: 'palm', id: palm.id });
    this.view.set(null);
    const t = this.i18n.t().plan;
    this.message.set(
      at
        ? t.palmHere(palm.code, this.i18n.n(fix.accuracyM, 0))
        : t.palmHereUnplaced(palm.code),
    );
  }

  /** The selected palm's GPS position, standing at it. */
  protected async pinHere(): Promise<void> {
    const palm = this.selectedPalm();
    if (!palm) return;
    const taken = await this.fix();
    if (!taken) return;
    // A second fix, taken later, is averaged with the first.
    const fix = mergeFix(fixOf(palm), taken);
    const r = placeByGps(
      palm.id,
      fix,
      this.store.palms(),
      this.store.elements(),
      palm.at ?? null,
    );
    await this.put('palm.saved', {
      ...palm,
      lat: fix.lat,
      lon: fix.lon,
      accuracyM: fix.accuracyM,
      fixes: fix.fixes,
      at: r.at,
    });
    this.gpsSaid(palm.code, r, fix);
  }

  /**
   * The selected element where the phone stands: a tower or a toilet
   * itself, a line's or a fence's start.
   */
  protected async elementHere(): Promise<void> {
    const game = this.selectedGame();
    if (!game) return;
    await this.act(this.i18n.t().plan.edits.placed(game.element.code), () =>
      this.elementHereNow(),
    );
  }

  private async elementHereNow(): Promise<void> {
    const game = this.selectedGame();
    if (!game) return;
    const taken = await this.fix();
    if (!taken) return;
    const e = this.store.state().elements.get(game.element.id);
    if (!e) return;
    const fix = mergeFix(fixOf(e), taken);
    const current = this.elementAt().get(e.id) ?? null;
    const r = placeByGps(
      e.id,
      fix,
      this.store.palms(),
      this.store.elements(),
      current,
    );
    if (!r.at) {
      this.message.set(this.i18n.t().plan.gpsNeedsTie);
      return;
    }
    // Lines that started where it stood come along.
    if (current && r.moved && !LINE_KINDS.has(e.kind)) {
      for (const other of this.store.elements()) {
        if (
          other.id !== e.id &&
          other.at &&
          distanceBetween(other.at, current) < 0.3
        ) {
          await this.put('element.saved', { ...other, at: r.at });
        }
      }
    }
    await this.put('element.saved', {
      ...e,
      at: r.at,
      lat: fix.lat,
      lon: fix.lon,
      accuracyM: fix.accuracyM,
      fixes: fix.fixes,
      // Its start is now its own point, not the tower it hung from.
      fromId: null,
    });
    this.gpsSaid(e.code, r, fix);
  }

  private gpsSaid(
    code: string,
    r: { at: PlanPoint | null; moved: boolean },
    fix: {
      accuracyM: number;
      fixes: number;
      apartM: number | null;
      replaced: boolean;
    },
  ): void {
    // Show where it went: on a big site that can be off screen.
    if (r.moved) this.view.set(null);
    const t = this.i18n.t().plan;
    const acc = this.i18n.n(fix.accuracyM, 0);
    const said = !r.at
      ? t.palmHereUnplaced(code)
      : r.moved
        ? t.gpsPlaced(code, acc)
        : t.gpsTies(code, acc);
    const apart = this.i18n.n(fix.apartM ?? 0, 0);
    const how = fix.replaced
      ? t.fixReplaced(apart)
      : fix.fixes > 1
        ? t.fixAveraged(fix.fixes, apart)
        : '';
    const rough = fix.accuracyM > ROUGH_FIX_M ? t.fixRough : '';
    this.message.set([said, how, rough].filter(Boolean).join(' '));
  }

  /** The armed palm or game, where the phone stands. */
  protected async placeArmedByGps(): Promise<void> {
    const drop = this.placing();
    if (!drop) return;
    const fix = await this.fix();
    if (!fix) return;
    const self = drop.type === 'palm' ? drop.id : '';
    const r = placeByGps(
      self,
      fix,
      this.store.palms(),
      this.store.elements(),
      null,
    );
    if (!r.at) {
      this.message.set(this.i18n.t().plan.gpsNeedsTie);
      return;
    }
    this.view.set(null);
    await this.place(drop, r.at, fix);
  }

  /** One more corner on the selected fence. */
  private async cornerAt(p: PlanPoint): Promise<void> {
    const game = this.selectedGame();
    if (!game?.fence) return;
    const e = this.store.state().elements.get(game.element.id);
    if (!e) return;
    // The view holds still while the fence is drawn, so the next tap lands
    // where it's aimed.
    this.freeze();
    const next = e.at ? addCorner(e, p) : { ...e, at: roundPoint(p) };
    await this.put('element.saved', next);
    this.cursor.set(null);
    this.message.set(
      this.i18n.t().plan.cornerAdded(e.code, (next.corners?.length ?? 0) + 1),
    );
  }

  /** A fence corner where the phone stands. */
  protected async cornerHere(): Promise<void> {
    const fix = await this.fix();
    if (!fix) return;
    const geo = this.geo();
    if (!geo) {
      this.message.set(this.i18n.t().plan.gpsNeedsTie);
      return;
    }
    await this.cornerAt(toPlan(geo, fix));
  }

  protected async removeCorner(e: CourseElement): Promise<void> {
    await this.put('element.saved', dropLastCorner(e));
  }

  private async fix(): Promise<{
    lat: number;
    lon: number;
    accuracyM: number;
  } | null> {
    const t = this.i18n.t().plan;
    this.locating.set(true);
    this.message.set(t.locating);
    try {
      return await takeGpsFix(20, (n, acc) =>
        this.message.set(t.listening(n, this.i18n.n(acc, 0))),
      );
    } catch (e) {
      this.message.set(t.gpsFailed[e as GpsFailure] ?? t.gpsFailed.unavailable);
      return null;
    } finally {
      this.locating.set(false);
    }
  }

  protected pickLayer(l: MapLayer): void {
    this.layer.set(l);
    this.layerMenu.set(false);
    try {
      globalThis.localStorage?.setItem(MAP_KEY, l);
    } catch {
      // Not remembered: fine.
    }
  }

  protected toCable(lengthM: number): void {
    void this.router.navigate(['/tools/calc'], {
      queryParams: { span: Math.round(lengthM * 10) / 10 },
    });
  }

  protected value(event: Event): string {
    return (event.target as HTMLSelectElement).value;
  }

  /** Puts the chosen palm where the camera saw it, from the selection. */
  protected async sighted(s: Sighting): Promise<void> {
    const from = this.sightFrom();
    const palm = this.store.state().palms.get(this.sightTarget());
    if (!from || !palm) return;
    if (s.headingDeg === null) {
      this.message.set(this.i18n.t().sighting.noCompass);
      return;
    }
    const at = roundPoint(fromSighting(from, s.distanceM, s.headingDeg));
    await this.put('palm.saved', { ...palm, at });
    this.message.set(this.i18n.t().plan.sightPlaced(palm.code));
    this.sightTarget.set('');
  }
}

function readLayer(): MapLayer {
  try {
    const v = globalThis.localStorage?.getItem(MAP_KEY);
    // '0' and '1' were the old on/off switch.
    if (v === '0') return 'none';
    return MAP_LAYERS.includes(v as MapLayer) ? (v as MapLayer) : 'osm';
  } catch {
    return 'osm';
  }
}

function readTurn(): number {
  try {
    const v = Number(globalThis.localStorage?.getItem(TURN_KEY));
    return Number.isFinite(v) ? normTurn(v) : 0;
  } catch {
    return 0;
  }
}
