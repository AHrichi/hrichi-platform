import { NgTemplateOutlet } from '@angular/common';
import {
  afterRenderEffect,
  ChangeDetectionStrategy,
  Component,
  computed,
  contentChild,
  ElementRef,
  inject,
  input,
  model,
  signal,
  TemplateRef,
  viewChild,
  viewChildren,
} from '@angular/core';
import { isRtl } from '../direction';
import {
  type LinkPath,
  linkPaths,
  railPaths,
  type StationBox,
  type StationLink,
} from './route-paths';

/** Where a stop stands. */
export type RouteState = 'done' | 'current' | 'started' | 'waiting';

/** One stop on a line. */
export interface RouteStop {
  readonly id: string;
  /** Its name on the map; short ones read best. */
  readonly label: string;
  /** Two or three characters inside its mark: "14". */
  readonly mark: string;
  /** A few words under the name: "85 h". */
  readonly note?: string;
  readonly state: RouteState;
  /** How far it is, 0 to 1: a ring round the mark. */
  readonly progress?: number;
  /** A gate is where a line ends: a diamond instead of a circle. */
  readonly kind?: 'stop' | 'gate';
  /** The stops it builds on, by id. */
  readonly needs?: readonly string[];
}

/** One line of the map: a stage of the route, in its own colour. */
export interface RouteLine {
  readonly id: string;
  readonly label: string;
  /** Two characters at its head: "1". */
  readonly mark: string;
  readonly note?: string;
  /** A token, such as `var(--color-data-1)`. */
  readonly color: string;
  readonly stops: readonly RouteStop[];
}

/** What the map says besides the stops' own words. */
export interface RouteMapLabels {
  readonly done: string;
  readonly current: string;
  readonly started: string;
  readonly waiting: string;
  readonly needs: string;
  readonly opens: string;
}

const ENGLISH: RouteMapLabels = {
  done: 'Done',
  current: 'You are here',
  started: 'Started',
  waiting: 'Not started',
  needs: 'Builds on',
  opens: 'Opens',
};

/** Side by side from this width, and the details beside the map, in rem. */
const COLUMNS_FROM = 42;
const PANEL_FROM = 62;

let next = 0;

/**
 * A route as a metro map: every line a stage in its own colour, its stops in
 * order, a gate at its end, and the route going on to the next line. Thin
 * lines show what each stop builds on and what it opens: those of the stop
 * chosen, pointed at or focused stand out, and the others stay quiet.
 *
 * On a wide screen the lines are columns and the details of a stop show
 * beside or under them. On a narrow one it is a single line from top to
 * bottom, and the details open under the stop.
 *
 * The details are the `<ng-template>` given as content (context: the stop's
 * id). `start` is the stop to show before one is chosen: usually where the
 * reader is. A narrow map only draws its lines and keeps it closed.
 */
@Component({
  selector: 'ah-route-map',
  imports: [NgTemplateOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './route-map.html',
  styleUrl: './route-map.scss',
  host: {
    class: 'ah-route-map',
    '[class.is-columns]': 'columns()',
    '[class.has-panel]': 'beside()',
  },
})
export class RouteMap {
  readonly lines = input.required<readonly RouteLine[]>();
  /** Accessible name of the map. */
  readonly label = input.required<string>();
  /** The stop whose details show; `null` for none. */
  readonly selected = model<string | null>(null);
  readonly start = input<string | null>(null);
  readonly labels = input<RouteMapLabels>(ENGLISH);

  protected readonly detail =
    contentChild<TemplateRef<{ readonly $implicit: string }>>(TemplateRef);
  protected readonly uid = `ah-route-map-${++next}`;

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly map = viewChild.required<ElementRef<HTMLElement>>('map');
  // Heads and stops alike, in the order of the page.
  private readonly marks = viewChildren<ElementRef<HTMLElement>>('mark');
  private readonly words = viewChildren<ElementRef<HTMLElement>>('words');

  /** The host's width in rem, 0 until it is measured. */
  private readonly width = signal(0);
  protected readonly columns = computed(() => this.width() >= COLUMNS_FROM);
  protected readonly beside = computed(() => this.width() >= PANEL_FROM);
  protected readonly rows = computed(() =>
    Math.max(0, ...this.lines().map((line) => line.stops.length)),
  );

  private readonly resized = signal(0);
  private readonly frame = signal<{
    readonly boxes: readonly StationBox[];
    readonly width: number;
    readonly height: number;
    readonly rtl: boolean;
  } | null>(null, { equal: (a, b) => JSON.stringify(a) === JSON.stringify(b) });

  /** The stop under the pointer or the keyboard's focus. */
  private readonly preview = signal<string | null>(null);
  /** The stop whose links stand out. */
  protected readonly shown = computed(
    () => this.preview() ?? this.known(this.selected()) ?? this.start(),
  );
  /** The stop whose details are open. */
  protected readonly open = computed(() => {
    const selected = this.known(this.selected());
    return selected ?? (this.columns() ? this.known(this.start()) : null);
  });

  private readonly stops = computed(
    () =>
      new Map(
        this.lines().flatMap((line) =>
          line.stops.map((stop) => [stop.id, stop] as const),
        ),
      ),
  );
  private readonly links = computed<readonly StationLink[]>(() => {
    const stops = this.stops();
    return [...stops.values()].flatMap((to) =>
      (to.needs ?? [])
        .filter((from) => stops.has(from))
        .map((from) => ({ from, to: to.id })),
    );
  });
  /** What each stop builds on and opens, by id. */
  private readonly ties = computed(() => {
    const ties = new Map<string, { needs: string[]; opens: string[] }>();
    for (const id of this.stops().keys())
      ties.set(id, { needs: [], opens: [] });
    for (const { from, to } of this.links()) {
      ties.get(to)?.needs.push(from);
      ties.get(from)?.opens.push(to);
    }
    return ties;
  });

  protected readonly drawing = computed(() => {
    const frame = this.frame();
    if (!frame) return null;
    const layout = this.columns() ? 'columns' : 'list';
    const lines = this.lines();
    const stops = this.stops();
    const shown = this.shown();
    const links = this.links();
    const mine = (l: StationLink) => l.from === shown || l.to === shown;
    const key = (l: StationLink) => `${l.from}>${l.to}`;
    // Laid out together, so a line stays where it is when it lights up. A
    // list has no room for the quiet ones.
    const paths = linkPaths(
      frame.boxes,
      layout === 'columns' ? links : links.filter(mine),
      layout,
    );
    const draw = (l: LinkPath) => ({ ...l, key: key(l), need: l.to === shown });
    return {
      width: frame.width,
      height: frame.height,
      flip: frame.rtl ? `translate(${frame.width} 0) scale(-1 1)` : null,
      quiet: paths.filter((l) => !mine(l) && !l.along).map(draw),
      loud: paths.filter(mine).map(draw),
      rails: railPaths(frame.boxes, layout).map((rail) => ({
        key: key(rail),
        d: rail.d,
        color: lines[rail.line].color,
        done: this.passed(rail.from, rail.to, stops),
      })),
    };
  });

  constructor() {
    const observer =
      typeof ResizeObserver === 'function'
        ? new ResizeObserver(() => this.resized.update((n) => n + 1))
        : null;
    // The words too: a web font that arrives late changes how wide they are,
    // and the map keeps its size.
    afterRenderEffect({
      read: (onCleanup) => {
        for (const seen of [this.host, this.map(), ...this.words()])
          observer?.observe(seen.nativeElement);
        onCleanup(() => observer?.disconnect());
      },
    });
    afterRenderEffect({
      read: () => {
        // Whatever moves a stop: its words, the layout, open details, a new
        // size. All are read here, so the lines follow in the same frame.
        this.resized();
        this.columns();
        this.open();
        this.width.set(this.measureWidth());
        this.frame.set(this.measure(this.map().nativeElement));
      },
    });
  }

  protected toggle(id: string): void {
    // Closing makes room on a narrow map; the panel always shows a stop.
    const close = !this.columns() && this.selected() === id;
    this.selected.set(close ? null : id);
  }

  protected point(event: PointerEvent, id: string | null): void {
    // A tap would leave its preview behind.
    if (event.pointerType === 'mouse') this.preview.set(id);
  }

  protected focus(event: FocusEvent, id: string): void {
    if ((event.target as HTMLElement).matches(':focus-visible'))
      this.preview.set(id);
  }

  protected blur(): void {
    this.preview.set(null);
  }

  /** How the stop relates to the one shown: its links light it up too. */
  protected tie(id: string): 'needs' | 'opens' | null {
    const shown = this.shown();
    const ties = shown === null ? undefined : this.ties().get(shown);
    if (ties?.needs.includes(id)) return 'needs';
    return ties?.opens.includes(id) ? 'opens' : null;
  }

  /** The connections in words, for whoever can't see the lines. */
  protected connections(id: string): string {
    const ties = this.ties().get(id);
    const stops = this.stops();
    const names = (ids: readonly string[]) =>
      ids.map((n) => stops.get(n)?.label).join(', ');
    const { needs, opens } = this.labels();
    return [
      ties?.needs.length ? `${needs}: ${names(ties.needs)}.` : '',
      ties?.opens.length ? `${opens}: ${names(ties.opens)}.` : '',
    ]
      .filter(Boolean)
      .join(' ');
  }

  protected name(id: string): string {
    return this.stops().get(id)?.label ?? '';
  }

  private known(id: string | null): string | null {
    return id !== null && this.stops().has(id) ? id : null;
  }

  /** The route is solid behind the stops that are done. */
  private passed(
    from: string,
    to: string,
    stops: ReadonlyMap<string, RouteStop>,
  ): boolean {
    const before = stops.get(from);
    if (before) return before.state === 'done';
    // From a line's head: solid once its first stop is on the way.
    return (stops.get(to)?.state ?? 'waiting') !== 'waiting';
  }

  private measureWidth(): number {
    const host = this.host.nativeElement;
    const view = host.ownerDocument.defaultView;
    const root = view?.getComputedStyle(host.ownerDocument.documentElement);
    return host.clientWidth / (parseFloat(root?.fontSize ?? '') || 16);
  }

  private measure(map: HTMLElement) {
    const area = map.getBoundingClientRect();
    if (!area.width) return null;
    const rtl = isRtl(map);
    const along = (x: number) => (rtl ? area.right - x : x - area.left);
    const places = this.lines().flatMap((line, i) => [
      { id: `line:${line.id}`, line: i, row: 0 },
      ...line.stops.map((stop, j) => ({ id: stop.id, line: i, row: j + 1 })),
    ]);
    const marks = this.marks();
    const words = this.words();
    const boxes = places.flatMap((place, i): StationBox[] => {
      const mark = marks[i]?.nativeElement.getBoundingClientRect();
      const text = words[i]?.nativeElement.getBoundingClientRect();
      if (!mark || !text) return [];
      const top = Math.min(mark.top, text.top) - area.top;
      const bottom = Math.max(mark.bottom, text.bottom) - area.top;
      return [
        {
          ...place,
          x: along((mark.left + mark.right) / 2),
          y: (mark.top + mark.bottom) / 2 - area.top,
          r: mark.width / 2,
          end: along(rtl ? text.left : text.right),
          top,
          bottom,
        },
      ];
    });
    return {
      boxes,
      width: Math.round(area.width),
      height: Math.round(area.height),
      rtl,
    };
  }
}
