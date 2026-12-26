import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  type ElementRef,
  inject,
  input,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import {
  atThePark,
  elementPath,
  GABES_AT,
  initials,
  type LatLon,
  mapTiles,
  type PlaceAge,
  planBounds,
  planGeo,
  type PlanGeo,
  type PlanPoint,
  spotPlaces,
  spreadOut,
  tileZoom,
  toLatLon,
  toPlan,
} from '@ah/products/gabes/domain';
import { BuildStore } from '../build-store';
import { LAYER_TILES, readLayer } from '../shared/map-layers';
import { TeammatesI18n } from './teammates-i18n';

/** Someone on the map, as the page says them. */
export interface MapPerson extends LatLon {
  readonly id: string;
  readonly name: string;
  readonly accuracyM: number;
  readonly age: PlaceAge;
  /** How old the place is, in words. */
  readonly since: string;
  readonly me: boolean;
}

/** Where the map looks: its middle, m on the plan, and m in a pixel. */
interface View {
  readonly x: number;
  readonly y: number;
  readonly scale: number;
}

/** Room between two markers, px: each can be read and tapped. */
const MARKER_ROOM = 56;
/** Kept clear at the edges when the map is fitted to people, px. */
const EDGE = 48;
const CLOSEST = 0.08;
const FURTHEST = 3000;
/** The least the map shows of the ground when it fits people, m. */
const LEAST_M = 140;

const clampScale = (s: number) => Math.min(Math.max(s, CLOSEST), FURTHEST);

/**
 * The team on the map (ADR-0066): the free map tiles the plan uses, what is
 * built drawn faint, and a marker for each person who shares their place.
 * Everything it says is in the list beside it too, with a button that
 * brings the map there: dragging and pinching are only the quick way.
 */
@Component({
  selector: 'ga-team-map',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './team-map.html',
  styleUrl: './team-map.scss',
})
export class TeamMap {
  protected readonly i18n = inject(TeammatesI18n);
  private readonly store = inject(BuildStore);

  readonly people = input.required<readonly MapPerson[]>();
  /** The team has been read: the map can choose where it opens. */
  readonly loaded = input(false);
  readonly picked = input<string | null>(null);
  readonly pick = output<string>();

  private readonly frame = viewChild.required<ElementRef<HTMLElement>>('frame');
  private readonly size = signal({ w: 0, h: 0 });
  private readonly view = signal<View | null>(null);
  private readonly pointers = new Map<number, PlanPoint>();

  /** How the plan sits on the earth, or Gabès when nothing ties them. */
  private readonly geo = computed(
    (): PlanGeo =>
      planGeo(this.store.palms(), this.store.elements()) ?? {
        anchor: GABES_AT,
        at: { x: 0, y: 0 },
        palms: 0,
      },
  );
  private readonly tied = computed(() => this.geo().palms > 0);

  /** What is built, as lines and spots on the plan, m. */
  private readonly built = computed(() => {
    if (!this.tied()) return [];
    const { palms } = this.store.state();
    const elements = this.store.elements();
    const spots = spotPlaces(elements, palms);
    return elements.flatMap((e) => {
      const { points } = elementPath(e, palms, spots);
      return points.length ? [{ id: e.id, points }] : [];
    });
  });
  private readonly parkMiddle = computed((): LatLon => {
    const box = planBounds(this.built().flatMap((b) => b.points));
    return box
      ? toLatLon(this.geo(), {
          x: (box.minX + box.maxX) / 2,
          y: (box.minY + box.maxY) / 2,
        })
      : this.geo().anchor;
  });

  protected readonly box = computed(() => {
    const { w, h } = this.size();
    return `0 0 ${w || 1} ${h || 1}`;
  });
  private readonly shown = computed(
    (): View => this.view() ?? { ...this.fitPark(), scale: 1 },
  );

  private toScreen(p: PlanPoint): PlanPoint {
    const v = this.shown();
    const { w, h } = this.size();
    return {
      x: w / 2 + (p.x - v.x) / v.scale,
      y: h / 2 - (p.y - v.y) / v.scale,
    };
  }

  protected readonly source = (() => {
    const layer = readLayer();
    return LAYER_TILES[layer === 'none' ? 'osm' : layer];
  })();
  protected readonly tiles = computed(() => {
    const view = this.view();
    const { w, h } = this.size();
    if (!view || !w || !h) return [];
    const geo = this.geo();
    const ratio = Math.min(globalThis.devicePixelRatio || 1, 2);
    const z = Math.min(
      tileZoom(view.scale / ratio, geo.anchor.lat),
      this.source.maxZoom,
    );
    const area = {
      minX: view.x - (w / 2) * view.scale,
      maxX: view.x + (w / 2) * view.scale,
      minY: view.y - (h / 2) * view.scale,
      maxY: view.y + (h / 2) * view.scale,
    };
    return mapTiles(geo, area, z, 120).map((t) => {
      const nw = this.toScreen(t.nw);
      const se = this.toScreen(t.se);
      return {
        href: `${this.source.url}/${t.z}/${t.x}/${t.y}.png`,
        x: nw.x,
        y: nw.y,
        // A hair over, so no line shows between two tiles.
        w: se.x - nw.x + 0.5,
        h: se.y - nw.y + 0.5,
      };
    });
  });

  protected readonly shapes = computed(() =>
    this.built().map((b) => {
      const at = b.points.map((p) => this.toScreen(p));
      return {
        id: b.id,
        spot: at.length === 1 ? (at[0] as PlanPoint) : null,
        line: at.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' '),
      };
    }),
  );

  protected readonly markers = computed(() => {
    const geo = this.geo();
    const { scale } = this.shown();
    const { w, h } = this.size();
    // Who was picked is drawn last, over the others.
    const people = [...this.people()].sort(
      (a, b) => Number(a.id === this.picked()) - Number(b.id === this.picked()),
    );
    const spots = people.map((p) => this.toScreen(toPlan(geo, p)));
    const places = spreadOut(spots, MARKER_ROOM);
    return people.flatMap((p, i) => {
      const spot = spots[i] as PlanPoint;
      const at = places[i] as PlanPoint;
      // Off the map: not reachable by Tab either.
      if (at.x < 0 || at.y < 0 || at.x > w || at.y > h) return [];
      return [
        {
          person: p,
          initials: initials(p.name),
          at,
          spot,
          moved: Math.hypot(at.x - spot.x, at.y - spot.y) > 4,
          /** How sure the place is, as a circle worth drawing. */
          sure: p.age === 'old' ? 0 : p.accuracyM / scale,
        },
      ];
    });
  });

  private readonly here = computed(() =>
    atThePark(this.people(), this.parkMiddle()),
  );
  /** People too far for the map's first view. */
  protected readonly away = computed(
    () => this.people().length - this.here().length,
  );
  protected readonly me = computed(() => this.people().find((p) => p.me));

  constructor() {
    const destroy = inject(DestroyRef);
    effect((onCleanup) => {
      const el = this.frame().nativeElement;
      const measure = () =>
        this.size.set({ w: el.clientWidth, h: el.clientHeight });
      measure();
      if (typeof ResizeObserver === 'undefined') return;
      const watch = new ResizeObserver(measure);
      watch.observe(el);
      onCleanup(() => watch.disconnect());
    });
    // It opens on the people at the park, once, then stays where it is put:
    // a map that follows everyone can't be read.
    effect(() => {
      if (!this.loaded() || !this.size().w || this.view()) return;
      untracked(() => this.toPark());
    });
    effect(() => {
      const id = this.picked();
      if (!id || !this.size().w || !this.loaded()) return;
      untracked(() => this.lookAt(id));
    });
    destroy.onDestroy(() => this.pointers.clear());
  }

  protected toPark(): void {
    this.view.set(this.fitPark());
  }

  protected toEveryone(): void {
    const geo = this.geo();
    this.view.set(
      this.fit([
        ...this.people().map((p) => toPlan(geo, p)),
        toPlan(geo, this.parkMiddle()),
      ]),
    );
  }

  protected toMe(): void {
    const me = this.me();
    if (me) this.lookAt(me.id);
  }

  /** Brings the map to someone; the page's buttons call it. */
  lookAt(id: string): void {
    const p = this.people().find((x) => x.id === id);
    if (!p) return;
    const at = toPlan(this.geo(), p);
    const scale = Math.min(this.view()?.scale ?? 0.4, 0.4);
    this.view.set({ x: at.x, y: at.y, scale });
  }

  private fitPark(): View {
    const geo = this.geo();
    const here = this.here().map((p) => toPlan(geo, p));
    return this.fit(here.length ? here : [toPlan(geo, this.parkMiddle())]);
  }

  private fit(points: readonly PlanPoint[]): View {
    const box = planBounds(points) ?? { minX: 0, minY: 0, maxX: 0, maxY: 0 };
    const { w, h } = this.size();
    const wide = Math.max(box.maxX - box.minX, LEAST_M);
    const high = Math.max(box.maxY - box.minY, LEAST_M);
    return {
      x: (box.minX + box.maxX) / 2,
      y: (box.minY + box.maxY) / 2,
      scale: clampScale(
        Math.max(
          wide / Math.max(w - 2 * EDGE, 1),
          high / Math.max(h - 2 * EDGE, 1),
        ),
      ),
    };
  }

  // ------------------------------------------------- moving the map --

  /** `by` above 1 shows more ground; the point under `at` stays put. */
  protected zoom(by: number, at?: PlanPoint): void {
    const v = this.shown();
    const { w, h } = this.size();
    const scale = clampScale(v.scale * by);
    const dx = (at?.x ?? w / 2) - w / 2;
    const dy = h / 2 - (at?.y ?? h / 2);
    this.view.set({
      x: v.x + dx * (v.scale - scale),
      y: v.y + dy * (v.scale - scale),
      scale,
    });
  }

  private pointIn(event: MouseEvent): PlanPoint {
    const r = this.frame().nativeElement.getBoundingClientRect();
    return { x: event.clientX - r.left, y: event.clientY - r.top };
  }

  protected wheel(event: WheelEvent): void {
    event.preventDefault();
    this.zoom(event.deltaY > 0 ? 1.2 : 1 / 1.2, this.pointIn(event));
  }

  protected down(event: PointerEvent): void {
    if (this.pointers.size >= 2) return;
    this.pointers.set(event.pointerId, this.pointIn(event));
    (event.currentTarget as Element).setPointerCapture?.(event.pointerId);
  }

  protected move(event: PointerEvent): void {
    const from = this.pointers.get(event.pointerId);
    if (!from) return;
    const to = this.pointIn(event);
    const other = [...this.pointers].find(
      ([id]) => id !== event.pointerId,
    )?.[1];
    this.pointers.set(event.pointerId, to);
    const v = this.shown();
    // With two fingers, the middle between them moves half as far.
    const share = other ? 0.5 : 1;
    this.view.set({
      ...v,
      x: v.x - (to.x - from.x) * v.scale * share,
      y: v.y + (to.y - from.y) * v.scale * share,
    });
    if (!other) return;
    const before = Math.hypot(from.x - other.x, from.y - other.y);
    const after = Math.hypot(to.x - other.x, to.y - other.y);
    if (before < 10 || after < 10) return;
    this.zoom(before / after, {
      x: (to.x + other.x) / 2,
      y: (to.y + other.y) / 2,
    });
  }

  protected up(event: PointerEvent): void {
    this.pointers.delete(event.pointerId);
  }
}
