import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  type CourseElement,
  freeSpot,
  spotPlaces,
} from '@ah/products/gabes/domain';
import {
  type ClimbWall,
  faceOffset,
  gridPoints,
  type GridPattern,
  HOLD_KINDS,
  HOLD_SIZE_CM,
  HOLD_SIZES,
  holdBox,
  holdPath,
  type HoldKind,
  type HoldShape,
  type HoldSize,
  holdTurn,
  KIND_SIZE,
  mountWall,
  nextRouteColour,
  normalizeShape,
  normalizeWall,
  ROUTE_COLOUR_LIST,
  ROUTE_COLOURS,
  type RouteColour,
  routeHolds,
  SHAPE_BASES,
  shapePath,
  type ShapeBase,
  snapToGrid,
  starterRoute,
  WALL_FACES,
  WALL_LIMITS,
  WALL_MAX_HOLDS,
  WALL_MOUNT_KINDS,
  WALL_PLAN_GAP_M,
  WALL_PROTECTIONS,
  type WallCheck,
  wallChecks,
  type WallFace,
  type WallHold,
  wallId,
  wallMaterials,
  type WallProtection,
  type WallRoute,
  wallTower,
} from '@ah/products/gabes/domain/howto';
import {
  AhBadge,
  AhButton,
  AhNumberField,
  AhSegmentedControl,
  AhTabs,
  type AhTabItem,
} from '@ah/ui';
import { map } from 'rxjs';
import { BuildI18n } from '../build-i18n';
import { BuildStore } from '../build-store';
import { type HoldMove, WallDrawing } from './wall-drawing';
import { WallI18n } from './wall-i18n';

type Tab =
  'holds' | 'routes' | 'shapes' | 'wall' | 'mount' | 'checks' | 'materials';

const TABS: readonly Tab[] = [
  'holds',
  'routes',
  'shapes',
  'wall',
  'mount',
  'checks',
  'materials',
];

/** What a tap on the wall puts there. */
interface Tool {
  readonly kind: HoldKind;
  readonly shapeId?: string;
}

type ShapeDraft = Omit<HoldShape, 'id'> & { readonly id: string | null };

const BLANK_SHAPE: ShapeDraft = {
  id: null,
  name: '',
  base: 'triangle',
  widthCm: 30,
  heightCm: 25,
  sides: 6,
  round: 0.3,
  volume: false,
};

/** Zoom steps: 0 fits the whole wall; the rest are times its width. */
const ZOOMS = [0, 1, 1.5, 2, 3] as const;
const SAVE_MS = 600;

/**
 * One climbing wall's designer (ADR-0037, climbing wall addendum): the
 * face drawn to scale with its T-nut grid; tap to put the chosen hold on
 * the nearest T-nut, drag to move it, keys to nudge and turn it. Routes
 * colour the holds; simple shapes of the owner's own join the library;
 * the size, the angle, the grid and how climbers are held are the
 * wall's; it sits on a tower or stands on its own. Checks and a
 * materials list follow the drawing. Changes save as they are made, on
 * the wall's element, so they sync like the rest of the course.
 */
@Component({
  selector: 'ga-wall-editor',
  imports: [
    AhBadge,
    AhButton,
    AhNumberField,
    AhSegmentedControl,
    AhTabs,
    RouterLink,
    WallDrawing,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './wall-editor.html',
  styleUrls: ['../build.scss', '../knots/knots.scss', './walls.scss'],
})
export class WallEditor {
  protected readonly i18n = inject(BuildI18n);
  protected readonly wi = inject(WallI18n);
  protected readonly store = inject(BuildStore);
  private readonly id = toSignal(
    inject(ActivatedRoute).paramMap.pipe(map((p) => p.get('wallId') ?? '')),
    { initialValue: '' },
  );

  protected readonly element = computed(
    () => this.store.state().elements.get(this.id()) ?? null,
  );
  protected readonly isWall = computed(
    () => this.element()?.kind === 'climbing-wall',
  );
  /** The wall being edited: saved a moment after each change. */
  protected readonly draft = signal<ClimbWall | null>(null);
  protected readonly name = signal('');
  private loadedId = '';
  private timer: ReturnType<typeof setTimeout> | null = null;
  protected readonly saving = signal(false);

  protected readonly tab = signal<Tab>('holds');
  protected readonly tool = signal<Tool | null>({ kind: 'jug' });
  protected readonly newSize = signal<HoldSize>(KIND_SIZE.jug);
  /** The route new holds go on. */
  protected readonly newRoute = signal<string | null>(null);
  protected readonly selectedId = signal<string | null>(null);
  protected readonly only = signal<string | null>(null);
  protected readonly marked = signal<readonly string[]>([]);
  protected readonly zoomIndex = signal(0);
  protected readonly message = signal('');
  private removedHold: WallHold | null = null;
  protected readonly canUndo = signal(false);
  protected readonly shape = signal<ShapeDraft>(BLANK_SHAPE);

  protected readonly kinds = HOLD_KINDS;
  protected readonly sizes = HOLD_SIZES;
  protected readonly sizeCm = HOLD_SIZE_CM;
  protected readonly colours = ROUTE_COLOUR_LIST;
  protected readonly colourHex = ROUTE_COLOURS;
  protected readonly bases = SHAPE_BASES;
  protected readonly faces = WALL_FACES;
  protected readonly protections = WALL_PROTECTIONS;
  protected readonly limits = WALL_LIMITS;
  protected readonly maxHolds = WALL_MAX_HOLDS;

  protected readonly zoom = computed(() => ZOOMS[this.zoomIndex()]);
  protected readonly canEdit = computed(
    () => this.store.canManage() && this.isWall(),
  );

  protected readonly tabs = computed<readonly AhTabItem<Tab>[]>(() => {
    const w = this.wi.w();
    const checks = this.checks().filter((c) => c.level !== 'info').length;
    return TABS.map((id) => ({
      id,
      label: w.tabs[id],
      ...(id === 'checks' && checks > 0 ? { count: checks } : {}),
    }));
  });

  protected readonly checks = computed<readonly WallCheck[]>(() => {
    const d = this.draft();
    return d ? wallChecks(d) : [];
  });
  protected readonly materials = computed(() => {
    const d = this.draft();
    return d ? wallMaterials(d) : null;
  });
  protected readonly selected = computed(() => {
    const id = this.selectedId();
    return this.draft()?.holds.find((h) => h.id === id) ?? null;
  });

  /** Shapes from the other walls, to borrow. */
  protected readonly otherShapes = computed(() => {
    const mine = new Set(this.draft()?.shapes.map((s) => s.id));
    const out = new Map<string, HoldShape>();
    for (const e of this.store.elements()) {
      if (e.kind !== 'climbing-wall' || e.id === this.id()) continue;
      for (const s of e.wall?.shapes ?? []) {
        if (!mine.has(s.id)) out.set(s.id, normalizeShape(s));
      }
    }
    return [...out.values()];
  });

  protected readonly towers = computed(() =>
    this.store.elements().filter((e) => WALL_MOUNT_KINDS.has(e.kind)),
  );
  protected readonly tower = computed(() => {
    const e = this.element();
    return e ? wallTower(e, this.store.state().elements) : null;
  });

  protected readonly Math = Math;
  protected readonly patternOptions = computed(() => {
    const w = this.wi.w();
    return (['square', 'staggered'] as const).map((value) => ({
      value,
      label: w.patterns[value],
    }));
  });
  protected readonly protectionOptions = computed(() => {
    const w = this.wi.w();
    return WALL_PROTECTIONS.map((value) => ({
      value,
      label: w.protections[value],
    }));
  });
  protected readonly mountOptions = computed(() => {
    const w = this.wi.w();
    return (['tower', 'free'] as const).map((value) => ({
      value,
      label: w.mounts[value],
    }));
  });
  protected readonly faceOptions = computed(() => {
    const w = this.wi.w();
    return WALL_FACES.map((value) => ({ value, label: w.faces[value] }));
  });

  constructor() {
    // Load the wall once it is in the store, and again when another phone
    // changed it while nothing here was waiting to save.
    effect(() => {
      const e = this.element();
      if (!e) return;
      untracked(() => {
        if (this.timer && this.loadedId === e.id) return;
        if (this.loadedId !== e.id) {
          this.selectedId.set(null);
          this.newRoute.set(null);
        }
        this.loadedId = e.id;
        this.draft.set(normalizeWall(e.wall));
        this.name.set(e.name);
      });
    });
    effect((onCleanup) => {
      if (!this.message()) return;
      const t = setTimeout(() => this.message.set(''), 5000);
      onCleanup(() => clearTimeout(t));
    });
    inject(DestroyRef).onDestroy(() => {
      if (this.timer) void this.flush();
    });
  }

  // -------------------------------------------------------------- saving --

  private change(next: ClimbWall): void {
    if (!this.canEdit()) return;
    this.draft.set(next);
    this.later();
  }

  private later(): void {
    if (this.timer) clearTimeout(this.timer);
    this.saving.set(true);
    this.timer = setTimeout(() => void this.flush(), SAVE_MS);
  }

  private async flush(): Promise<void> {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    const e = this.element();
    const wall = this.draft();
    if (!e || !wall) return;
    await this.store.record('element.saved', {
      ...e,
      name: this.name().trim(),
      wall,
    });
    this.saving.set(false);
  }

  protected setName(value: string): void {
    if (!this.canEdit()) return;
    this.name.set(value);
    this.later();
  }

  // --------------------------------------------------------------- holds --

  protected pickTool(tool: Tool): void {
    this.tool.set(tool);
    if (tool.kind !== 'custom') this.newSize.set(KIND_SIZE[tool.kind]);
    this.selectedId.set(null);
  }

  protected isTool(kind: HoldKind, shapeId?: string): boolean {
    const t = this.tool();
    return !!t && t.kind === kind && (t.shapeId ?? '') === (shapeId ?? '');
  }

  protected toolName(): string {
    const t = this.tool();
    const w = this.wi.w();
    if (!t) return '';
    if (t.kind !== 'custom') return w.kinds[t.kind];
    return (
      this.draft()?.shapes.find((s) => s.id === t.shapeId)?.name ||
      w.kinds.custom
    );
  }

  /** A tray button's little drawing. */
  protected icon(kind: HoldKind, shape?: HoldShape): { d: string; vb: string } {
    const hold = {
      kind,
      size:
        kind === 'volume' || kind === 'large' ? ('l' as const) : ('m' as const),
      shapeId: shape?.id ?? null,
    };
    const shapes = shape ? [shape] : [];
    const b = holdBox(hold, shapes);
    const r = Math.max(b.w, b.h) / 2 + 2;
    return {
      d: holdPath(hold, shapes),
      vb: `${-r} ${-r} ${2 * r} ${2 * r}`,
    };
  }

  protected shapeIcon(s: ShapeDraft): { d: string; vb: string } {
    const r = Math.max(s.widthCm, s.heightCm) / 2 + 2;
    return { d: shapePath(s), vb: `${-r} ${-r} ${2 * r} ${2 * r}` };
  }

  protected tapped(p: { x: number; y: number }): void {
    const d = this.draft();
    const tool = this.tool();
    if (!d) return;
    if (!tool || !this.canEdit()) {
      this.selectedId.set(null);
      return;
    }
    this.add(d, tool, snapToGrid(d, p));
  }

  /** For the keyboard: the chosen hold on a free T-nut near the middle. */
  protected addFree(): void {
    const d = this.draft();
    const tool = this.tool();
    if (!d || !tool) return;
    const want = { x: d.widthM / 2, y: Math.min(1.2, d.heightM / 2) };
    const free = gridPoints(d)
      .filter(
        (p) => !d.holds.some((h) => Math.hypot(h.x - p.x, h.y - p.y) < 0.15),
      )
      .sort(
        (a, b) =>
          Math.hypot(a.x - want.x, a.y - want.y) -
          Math.hypot(b.x - want.x, b.y - want.y),
      )[0];
    this.add(d, tool, free ?? snapToGrid(d, want));
  }

  private add(d: ClimbWall, tool: Tool, at: { x: number; y: number }): void {
    const w = this.wi.w();
    if (d.holds.length >= WALL_MAX_HOLDS) {
      this.message.set(w.full(WALL_MAX_HOLDS));
      return;
    }
    const hold: WallHold = {
      id: wallId(d, 'h'),
      kind: tool.kind,
      ...(tool.shapeId ? { shapeId: tool.shapeId } : {}),
      x: at.x,
      y: at.y,
      turn: 0,
      size: this.newSize(),
      routeId: this.newRoute(),
    };
    this.change({ ...d, holds: [...d.holds, hold] });
    this.selectedId.set(hold.id);
    this.message.set(w.added(this.toolName()));
  }

  protected pick(id: string | null): void {
    this.selectedId.set(id);
    this.marked.set([]);
  }

  private patchHold(id: string, patch: Partial<WallHold>): void {
    const d = this.draft();
    if (!d) return;
    this.change({
      ...d,
      holds: d.holds.map((h) => (h.id === id ? { ...h, ...patch } : h)),
    });
  }

  protected moved(m: HoldMove): void {
    this.patchHold(m.id, { x: m.at.x, y: m.at.y });
  }

  protected turned(id: string): void {
    const h = this.draft()?.holds.find((x) => x.id === id);
    if (h) this.patchHold(id, { turn: holdTurn(h.turn + 45) });
  }

  protected setTurn(id: string, deg: number | null): void {
    if (deg !== null) this.patchHold(id, { turn: holdTurn(deg) });
  }

  protected setSize(id: string, size: HoldSize): void {
    this.patchHold(id, { size });
  }

  protected setRoute(id: string, routeId: string): void {
    this.patchHold(id, { routeId: routeId || null });
  }

  protected setRole(id: string, role: 'none' | 'start' | 'top'): void {
    this.patchHold(id, { role: role === 'none' ? null : role });
  }

  protected setScrewOn(id: string, on: boolean): void {
    this.patchHold(id, { screwOn: on || undefined });
  }

  protected removed(id: string): void {
    const d = this.draft();
    const h = d?.holds.find((x) => x.id === id);
    if (!d || !h) return;
    this.removedHold = h;
    this.canUndo.set(true);
    this.change({ ...d, holds: d.holds.filter((x) => x.id !== id) });
    this.selectedId.set(null);
    this.message.set(this.wi.w().removed);
  }

  protected undoRemove(): void {
    const d = this.draft();
    const h = this.removedHold;
    if (!d || !h) return;
    this.removedHold = null;
    this.canUndo.set(false);
    this.change({ ...d, holds: [...d.holds, h] });
    this.selectedId.set(h.id);
  }

  protected copyHold(id: string): void {
    const d = this.draft();
    const h = d?.holds.find((x) => x.id === id);
    if (!d || !h) return;
    if (d.holds.length >= WALL_MAX_HOLDS) {
      this.message.set(this.wi.w().full(WALL_MAX_HOLDS));
      return;
    }
    const at = snapToGrid(d, { x: h.x + d.gridM * 2, y: h.y });
    const copy = { ...h, id: wallId(d, 'h'), x: at.x, y: at.y };
    this.change({ ...d, holds: [...d.holds, copy] });
    this.selectedId.set(copy.id);
  }

  protected holdLabel = (h: WallHold): string => {
    const w = this.wi.w();
    const d = this.draft();
    const route = d?.routes.find((r) => r.id === h.routeId);
    const kind =
      h.kind === 'custom'
        ? d?.shapes.find((s) => s.id === h.shapeId)?.name || w.kinds.custom
        : w.kinds[h.kind];
    return w.holdLabel(
      kind,
      route ? this.routeTitle(route) : w.noRoute,
      this.i18n.n(h.x, 2),
      this.i18n.n(h.y, 2),
    );
  };

  protected snapAll(): void {
    const d = this.draft();
    if (!d) return;
    this.change({
      ...d,
      holds: d.holds.map((h) =>
        h.screwOn ? h : { ...h, ...snapToGrid(d, h) },
      ),
    });
  }

  // -------------------------------------------------------------- routes --

  protected routeTitle(r: WallRoute): string {
    const w = this.wi.w();
    return r.name || w.routeTitle(w.colours[r.colour], r.grade);
  }

  protected routeCount(id: string): number {
    const d = this.draft();
    return d ? routeHolds(d, id).length : 0;
  }

  protected addRoute(): void {
    const d = this.draft();
    if (!d) return;
    const route: WallRoute = {
      id: wallId(d, 'r'),
      name: '',
      colour: nextRouteColour(d),
      grade: '',
    };
    this.change({ ...d, routes: [...d.routes, route] });
    this.newRoute.set(route.id);
  }

  protected addStarter(): void {
    const d = this.draft();
    if (!d) return;
    const route: WallRoute = {
      id: wallId(d, 'r'),
      name: '',
      colour: nextRouteColour(d),
      grade: '',
    };
    const made = new Set<string>();
    const next = starterRoute(d, route, () => {
      let id = wallId(d, 'h');
      while (made.has(id)) id = wallId(d, 'h');
      made.add(id);
      return id;
    });
    if (next.holds.length > WALL_MAX_HOLDS) {
      this.message.set(this.wi.w().full(WALL_MAX_HOLDS));
      return;
    }
    this.change(next);
    this.newRoute.set(route.id);
  }

  protected patchRoute(id: string, patch: Partial<WallRoute>): void {
    const d = this.draft();
    if (!d) return;
    this.change({
      ...d,
      routes: d.routes.map((r) => (r.id === id ? { ...r, ...patch } : r)),
    });
  }

  protected deleteRoute(id: string): void {
    const d = this.draft();
    if (!d) return;
    this.change({
      ...d,
      routes: d.routes.filter((r) => r.id !== id),
      holds: d.holds.map((h) =>
        h.routeId === id ? { ...h, routeId: null } : h,
      ),
    });
    if (this.newRoute() === id) this.newRoute.set(null);
    if (this.only() === id) this.only.set(null);
  }

  protected setColour(id: string, colour: string): void {
    if ((ROUTE_COLOUR_LIST as string[]).includes(colour)) {
      this.patchRoute(id, { colour: colour as RouteColour });
    }
  }

  // -------------------------------------------------------------- shapes --

  protected patchShape(patch: Partial<ShapeDraft>): void {
    this.shape.update((s) => ({ ...s, ...patch }));
  }

  protected setBase(base: string): void {
    if ((SHAPE_BASES as string[]).includes(base)) {
      this.patchShape({ base: base as ShapeBase });
    }
  }

  protected editShape(s: HoldShape): void {
    this.shape.set({ ...s });
  }

  protected newShape(): void {
    this.shape.set(BLANK_SHAPE);
  }

  protected saveShape(): void {
    const d = this.draft();
    if (!d) return;
    const s = this.shape();
    const w = this.wi.w();
    const id = s.id ?? wallId(d, 's');
    const shape = normalizeShape({
      ...s,
      id,
      name: s.name.trim() || w.bases[s.base],
    });
    const exists = d.shapes.some((x) => x.id === id);
    this.change({
      ...d,
      shapes: exists
        ? d.shapes.map((x) => (x.id === id ? shape : x))
        : [...d.shapes, shape],
    });
    this.shape.set({ ...shape });
    this.pickTool({ kind: 'custom', shapeId: id });
    this.newSize.set('m');
  }

  /** A shape from another wall: copied onto this one, then picked. */
  protected borrowShape(s: HoldShape): void {
    const d = this.draft();
    if (!d) return;
    this.change({ ...d, shapes: [...d.shapes, s] });
    this.pickTool({ kind: 'custom', shapeId: s.id });
  }

  protected shapeUses(id: string): number {
    return this.draft()?.holds.filter((h) => h.shapeId === id).length ?? 0;
  }

  protected deleteShape(id: string): void {
    const d = this.draft();
    if (!d || this.shapeUses(id) > 0) return;
    this.change({ ...d, shapes: d.shapes.filter((s) => s.id !== id) });
    if (this.tool()?.shapeId === id) this.tool.set({ kind: 'jug' });
    if (this.shape().id === id) this.shape.set(BLANK_SHAPE);
  }

  // ---------------------------------------------------------------- size --

  protected setDimension(
    key: 'widthM' | 'heightM' | 'angleDeg' | 'gridM',
    value: number | null,
  ): void {
    const d = this.draft();
    if (!d || value === null) return;
    const [lo, hi] = WALL_LIMITS[key];
    if (value < lo || value > hi) return;
    const next = normalizeWall({ ...d, [key]: value });
    this.change(next);
    if (key === 'widthM' || key === 'heightM') {
      const before = this.offWall(d);
      const after = this.offWall(next);
      if (after > before) this.message.set(this.wi.w().resized(after));
    }
  }

  private offWall(d: ClimbWall): number {
    return d.holds.filter(
      (h) => h.x < 0 || h.x > d.widthM || h.y < 0 || h.y > d.heightM,
    ).length;
  }

  protected setPattern(pattern: GridPattern): void {
    const d = this.draft();
    if (d) this.change({ ...d, pattern });
  }

  protected setProtection(protection: WallProtection): void {
    const d = this.draft();
    if (d) this.change({ ...d, protection });
  }

  // --------------------------------------------------------------- mount --

  protected mountChoice = computed<'tower' | 'free'>(() =>
    this.tower() ? 'tower' : 'free',
  );

  protected async setMount(choice: 'tower' | 'free'): Promise<void> {
    const e = this.element();
    if (!e || !this.canEdit() || choice === this.mountChoice()) return;
    if (choice === 'tower') {
      const t = this.towers()[0];
      if (t) await this.saveElement(mountWall(e, { towerId: t.id }));
      return;
    }
    await this.saveElement(mountWall(e, { at: this.freeAt(e) }));
  }

  /** Beside its tower, on the side it was on; else near the plan's middle. */
  private freeAt(e: CourseElement) {
    const spots = spotPlaces(this.store.elements(), this.store.state().palms);
    const taken = [...spots.values()];
    const towerAt = e.fromId ? spots.get(e.fromId) : null;
    const face = this.draft()?.face ?? 's';
    if (towerAt) {
      const o = faceOffset(face, WALL_PLAN_GAP_M + 1);
      return freeSpot({ x: towerAt.x + o.x, y: towerAt.y + o.y }, taken, 2);
    }
    return e.at ?? freeSpot({ x: 0, y: 0 }, taken, 3);
  }

  protected async setTower(id: string): Promise<void> {
    const e = this.element();
    if (!e || !this.canEdit() || !id) return;
    await this.saveElement(mountWall(e, { towerId: id }));
  }

  protected setFace(face: WallFace): void {
    const d = this.draft();
    if (d) this.change({ ...d, face });
  }

  private async saveElement(next: CourseElement): Promise<void> {
    if (this.timer) await this.flush();
    await this.store.record('element.saved', {
      ...next,
      name: this.name().trim(),
      wall: this.draft() ?? next.wall,
    });
  }

  // -------------------------------------------------------------- checks --

  protected checkText(c: WallCheck): string {
    const w = this.wi.w();
    const route = this.draft()?.routes.find((r) => r.id === c.routeId);
    const v = c.value === undefined ? '' : this.i18n.n(c.value, 2);
    return w.check[c.id](v, route ? this.routeTitle(route) : '');
  }

  protected showCheck(c: WallCheck): void {
    this.marked.set(c.holdIds);
    this.selectedId.set(null);
    if (c.routeId) this.only.set(null);
    this.message.set(this.checkText(c));
  }

  protected levelVariant(c: WallCheck): 'danger' | 'warning' | 'info' {
    return c.level === 'bad'
      ? 'danger'
      : c.level === 'warn'
        ? 'warning'
        : 'info';
  }

  // ---------------------------------------------------------------- zoom --

  protected zoomBy(step: number): void {
    this.zoomIndex.update((i) =>
      Math.min(ZOOMS.length - 1, Math.max(0, i + step)),
    );
  }

  protected value(event: Event): string {
    return (event.target as HTMLInputElement | HTMLSelectElement).value;
  }

  protected checked(event: Event): boolean {
    return (event.target as HTMLInputElement).checked;
  }
}
