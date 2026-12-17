import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  blankPalm,
  connectLine,
  type CourseElement,
  deleteElement,
  type ElementKind,
  freeSpot,
  GAME_KINDS,
  LINE_KINDS,
  nextPalmCode,
  type PlanPoint,
  roundPoint,
  SITE_KINDS,
} from '@ah/products/gabes/domain';
import { defaultWall } from '@ah/products/gabes/domain/howto';
import {
  elementForDrop,
  FIELD_TEMPLATES,
  type FieldTemplateId,
  fieldFromTemplate,
  HOUSE_TEMPLATES,
  type HouseTemplateId,
  houseFromTemplate,
  layoutOf,
  moveElementTo,
  newHouse,
  newPaintballField,
  normalizeField,
  type ParkItem,
  parkModel,
} from '@ah/products/gabes/domain/scene';
import { AhButton, AhFoldSection } from '@ah/ui';
import { BuildI18n } from '../build-i18n';
import { BuildStore, type PalmDeletion } from '../build-store';
import { KIND_ICONS, PALM_ICON } from '../shared/kind-icon';
import { DropTray, type TrayGroup, type TrayItem } from '../three-d/drop-tray';
import type { SceneContent } from '../three-d/park-scene';
import { SceneI18n } from '../three-d/scene-i18n';
import { type SceneKey, SceneView } from '../three-d/scene-view';

const NUDGE_M = 0.5;

/** What the last delete took, to put back. */
type Removed =
  | { readonly type: 'palm'; readonly d: PalmDeletion }
  | { readonly type: 'elements'; readonly before: readonly CourseElement[] };

/**
 * The whole park in 3D (ADR-0037, 3D addendum): every palm, game,
 * building, fence, climbing wall and paintball field on the site plan,
 * drawn standing up. Drag from the tray onto the ground to add (as on the
 * flat plan: a line dropped by a palm starts there, a wall by a tower goes
 * on it), drag what stands on its own to move it, tap to see what it is
 * and open its page. It edits the same records as the flat plan.
 */
@Component({
  selector: 'ga-park-3d-screen',
  imports: [AhButton, AhFoldSection, DropTray, RouterLink, SceneView],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './park-3d-screen.html',
  styleUrls: ['../build.scss', '../paintball/paintball.scss'],
})
export class Park3dScreen {
  protected readonly i18n = inject(BuildI18n);
  protected readonly si = inject(SceneI18n);
  protected readonly store = inject(BuildStore);
  private readonly view = viewChild(SceneView);

  protected readonly selectedId = signal<string | null>(null);
  /** A line waiting for the palm or tower it goes to. */
  protected readonly connecting = signal<string | null>(null);
  protected readonly message = signal('');
  private removed: Removed | null = null;
  protected readonly canUndo = signal(false);

  protected readonly model = computed(() => {
    const signed = new Set(
      [...this.store.palmStates()]
        .filter(([, s]) => s === 'signed')
        .map(([id]) => id),
    );
    return parkModel(this.store.palms(), this.store.elements(), signed);
  });
  protected readonly content = computed<SceneContent>(() => ({
    mode: 'park',
    park: this.model(),
  }));
  private readonly items = computed(
    () => new Map(this.model().items.map((i) => [i.id, i] as const)),
  );
  protected readonly selected = computed(() => {
    const id = this.selectedId();
    return id ? (this.items().get(id) ?? null) : null;
  });
  protected readonly selectedElement = computed(() => {
    const id = this.selectedId();
    return id ? (this.store.state().elements.get(id) ?? null) : null;
  });
  protected readonly unplaced = computed(() =>
    this.store.palms().filter((p) => !p.at),
  );

  protected readonly trayGroups = computed<readonly TrayGroup[]>(() => {
    const g = this.si.s().park.groups;
    return [
      { id: 'palm', label: g.palm },
      { id: 'fields', label: g.fields },
      { id: 'houses', label: g.houses },
      { id: 'games', label: g.games },
      { id: 'site', label: g.site },
    ];
  });
  protected readonly trayItems = computed<readonly TrayItem[]>(() => {
    const s = this.si.s();
    const kinds = this.i18n.t().elements.kinds;
    const palms: TrayItem[] = [
      { id: 'new-palm', label: s.park.newPalm, icon: PALM_ICON, group: 'palm' },
      ...this.unplaced().map((p) => ({
        id: `palm:${p.id}`,
        label: p.code,
        icon: PALM_ICON,
        group: 'palm',
      })),
    ];
    const fields: TrayItem[] = FIELD_TEMPLATES.map((t) => ({
      id: `pb:${t}`,
      label: s.pb.templates[t].name,
      icon: KIND_ICONS['paintball-field'],
      group: 'fields',
    }));
    const houses: TrayItem[] = HOUSE_TEMPLATES.map((t) => ({
      id: `house:${t}`,
      label: s.house.templates[t].name,
      icon: KIND_ICONS.house,
      group: 'houses',
    }));
    const games: TrayItem[] = GAME_KINDS.filter(
      (k) => k !== 'paintball-field',
    ).map((k) => ({
      id: `kind:${k}`,
      label: kinds[k],
      icon: KIND_ICONS[k],
      group: 'games',
    }));
    const site: TrayItem[] = [...SITE_KINDS]
      .filter((k) => k !== 'house')
      .map((k) => ({
        id: `kind:${k}`,
        label: kinds[k],
        icon: KIND_ICONS[k],
        group: 'site',
      }));
    return [...palms, ...fields, ...houses, ...games, ...site];
  });

  /** Everything, for the list under the view (and with no 3D at all). */
  protected readonly list = computed(() =>
    this.model().items.map((item) => ({
      id: item.id,
      label: `${item.code} · ${this.nameOf(item)}`,
      icon: this.iconOf(item),
    })),
  );

  protected readonly movable = (id: string): boolean => {
    if (!this.store.canManage()) return false;
    const item = this.items().get(id);
    if (!item) return false;
    switch (item.type) {
      case 'palm':
      case 'field':
      case 'fence':
        return true;
      case 'spot':
        return item.movable;
      case 'wall':
        return !item.onTower;
      case 'line':
        return false;
    }
  };

  protected readonly dragTo = () => null;

  constructor() {
    effect((onCleanup) => {
      if (!this.message()) return;
      const t = setTimeout(() => this.message.set(''), 6000);
      onCleanup(() => clearTimeout(t));
    });
  }

  // ------------------------------------------------------------ adding --

  protected trayDrop(ev: {
    id: string;
    clientX: number;
    clientY: number;
  }): void {
    const at = this.view()?.groundAt(ev.clientX, ev.clientY);
    if (at) void this.add(ev.id, at);
  }

  protected trayTap(id: string): void {
    void this.add(id, this.view()?.centre() ?? { x: 0, y: 0 });
  }

  private taken(): PlanPoint[] {
    const out: PlanPoint[] = [];
    for (const p of this.store.palms()) if (p.at) out.push(p.at);
    for (const e of this.store.elements()) if (e.at) out.push(e.at);
    return out;
  }

  private async add(id: string, want: PlanPoint): Promise<void> {
    if (!this.store.canManage()) return;
    const s = this.si.s().park;
    const at = roundPoint(want);
    if (id === 'new-palm' || id.startsWith('palm:')) {
      const spot = freeSpot(at, this.taken(), 2.5);
      const existing = id.startsWith('palm:')
        ? this.store.state().palms.get(id.slice(5))
        : null;
      const palm = existing
        ? { ...existing, at: spot }
        : blankPalm(crypto.randomUUID(), nextPalmCode(this.store.palms()), {
            at: spot,
          });
      await this.store.record('palm.saved', palm);
      this.selectedId.set(palm.id);
      this.message.set(s.added(palm.code) + this.shifted(at, spot));
      return;
    }
    if (id.startsWith('pb:') || id.startsWith('house:')) {
      const house = id.startsWith('house:');
      const e = house
        ? newHouse(
            crypto.randomUUID(),
            this.store.elements(),
            this.store.palms(),
            id.slice(6) as HouseTemplateId,
            null,
          )
        : newPaintballField(
            crypto.randomUUID(),
            this.store.elements(),
            this.store.palms(),
            id.slice(3) as FieldTemplateId,
            null,
          );
      // Where it was dropped, clear of what is there.
      const f = layoutOf(e);
      const gap = Math.max(f.widthM, f.lengthM) / 2 + f.bufferM;
      const spot = freeSpot(at, this.taken(), gap);
      await this.store.record('element.saved', { ...e, at: roundPoint(spot) });
      this.selectedId.set(e.id);
      this.message.set(s.added(e.code) + this.shifted(at, spot));
      return;
    }
    const kind = id.slice(5) as ElementKind;
    const extra: Partial<CourseElement> =
      kind === 'climbing-wall'
        ? { wall: defaultWall() }
        : kind === 'paintball-field'
          ? { field: fieldFromTemplate('empty') }
          : kind === 'house'
            ? { field: houseFromTemplate('house-empty') }
            : {};
    const e = elementForDrop(
      crypto.randomUUID(),
      kind,
      at,
      this.store.palms(),
      this.store.elements(),
      extra,
    );
    await this.store.record('element.saved', e);
    this.selectedId.set(e.id);
    const placed = e.at;
    this.message.set(
      s.added(e.code) + (placed ? this.shifted(at, placed) : ''),
    );
    if (LINE_KINDS.has(kind)) {
      this.connecting.set(e.id);
      this.message.set(s.connectHint(e.code));
    }
  }

  private shifted(want: PlanPoint, got: PlanPoint): string {
    return Math.hypot(want.x - got.x, want.y - got.y) > 0.05
      ? ' ' + this.si.s().park.shifted
      : '';
  }

  // --------------------------------------------------------- in the view --

  protected async picked(ev: { id: string | null }): Promise<void> {
    const lineId = this.connecting();
    if (lineId && ev.id) {
      await this.connectTo(lineId, ev.id);
      return;
    }
    if (lineId && !ev.id) this.connecting.set(null);
    this.selectedId.set(ev.id);
  }

  private async connectTo(lineId: string, targetId: string): Promise<void> {
    const s = this.si.s().park;
    const line = this.store.state().elements.get(lineId);
    const item = this.items().get(targetId);
    if (!line || !item) return;
    const target =
      item.type === 'palm'
        ? ({ type: 'palm', id: item.id } as const)
        : item.type === 'spot' &&
            (item.kind === 'tower' || item.kind === 'platform')
          ? ({ type: 'element', id: item.id } as const)
          : null;
    if (!target) {
      this.message.set(s.notEnd);
      return;
    }
    const next = connectLine(line, target);
    this.connecting.set(null);
    if (!next) return;
    await this.store.record('element.saved', next);
    this.selectedId.set(line.id);
    this.message.set(s.connected(line.code, item.code));
  }

  protected async dropped(ev: { id: string; at: PlanPoint }): Promise<void> {
    const s = this.si.s().park;
    const palm = this.store.state().palms.get(ev.id);
    if (palm) {
      await this.store.record('palm.saved', { ...palm, at: roundPoint(ev.at) });
      this.message.set(s.moved(palm.code));
      return;
    }
    const e = this.store.state().elements.get(ev.id);
    if (!e) return;
    await this.store.record('element.saved', moveElementTo(e, ev.at));
    this.selectedId.set(e.id);
    this.message.set(s.moved(e.code));
  }

  protected keyed(key: SceneKey): void {
    const id = this.selectedId();
    if (!id) return;
    if (key === 'delete') {
      void this.remove();
      return;
    }
    if (key === 'turn') {
      void this.turnField(15);
      return;
    }
    if (!this.movable(id)) {
      this.message.set(this.si.s().park.fixed);
      return;
    }
    const step: Record<string, PlanPoint> = {
      left: { x: -NUDGE_M, y: 0 },
      right: { x: NUDGE_M, y: 0 },
      up: { x: 0, y: NUDGE_M },
      down: { x: 0, y: -NUDGE_M },
    };
    void this.nudge(step[key]);
  }

  protected async nudge(d: PlanPoint): Promise<void> {
    const id = this.selectedId();
    const item = id ? this.items().get(id) : null;
    if (!id || !item || !this.movable(id)) return;
    const from =
      item.type === 'fence' ? item.points[0] : 'at' in item ? item.at : null;
    if (!from) return;
    await this.dropped({ id, at: { x: from.x + d.x, y: from.y + d.y } });
  }

  protected async turnField(by: number): Promise<void> {
    const e = this.selectedElement();
    if (!e || !this.store.canManage()) return;
    if (e.kind !== 'paintball-field' && e.kind !== 'house') return;
    const f = layoutOf(e);
    await this.store.record('element.saved', {
      ...e,
      field: normalizeField({ ...f, turnDeg: f.turnDeg + by }),
    });
  }

  protected startConnect(): void {
    const e = this.selectedElement();
    if (!e || !LINE_KINDS.has(e.kind)) return;
    this.connecting.set(e.id);
    this.message.set(this.si.s().park.connectHint(e.code));
  }

  protected async remove(): Promise<void> {
    const id = this.selectedId();
    if (!id || !this.store.canManage()) return;
    const s = this.si.s().park;
    const palm = this.store.state().palms.get(id);
    if (palm) {
      const d = await this.store.deletePalm(palm);
      if (!d) {
        this.message.set(s.handedOver);
        return;
      }
      this.removed = { type: 'palm', d };
      this.canUndo.set(true);
      this.selectedId.set(null);
      this.message.set(s.removed(palm.code));
      return;
    }
    const e = this.store.state().elements.get(id);
    if (!e) return;
    if (e.stage === 'handed-over') {
      this.message.set(s.handedOver);
      return;
    }
    const all = this.store.elements();
    const changed = deleteElement(e, all, new Date().toISOString());
    const before = changed
      .map((c) => this.store.state().elements.get(c.id))
      .filter((x): x is CourseElement => !!x);
    for (const c of changed) await this.store.record('element.saved', c);
    this.removed = { type: 'elements', before };
    this.canUndo.set(true);
    this.selectedId.set(null);
    this.message.set(s.removed(e.code));
  }

  protected async undo(): Promise<void> {
    const r = this.removed;
    this.removed = null;
    this.canUndo.set(false);
    if (!r) return;
    if (r.type === 'palm') await this.store.restorePalm(r.d);
    else for (const e of r.before) await this.store.record('element.saved', e);
    this.message.set('');
  }

  // ------------------------------------------------------------ words --

  protected nameOf(item: ParkItem): string {
    const s = this.si.s();
    const kinds = this.i18n.t().elements.kinds;
    switch (item.type) {
      case 'palm':
        return s.park.palm;
      case 'spot':
      case 'line':
        return kinds[item.kind];
      case 'fence':
        return kinds.fence;
      case 'wall':
        return kinds['climbing-wall'];
      case 'field':
        return kinds[item.kind];
    }
  }

  protected iconOf(item: ParkItem): string {
    switch (item.type) {
      case 'palm':
        return PALM_ICON;
      case 'spot':
      case 'line':
        return KIND_ICONS[item.kind];
      case 'fence':
        return KIND_ICONS.fence;
      case 'wall':
        return KIND_ICONS['climbing-wall'];
      case 'field':
        return KIND_ICONS[item.kind];
    }
  }

  protected facts(item: ParkItem): string {
    const s = this.si.s();
    const n = (v: number) => this.i18n.n(v, 1);
    switch (item.type) {
      case 'palm':
        return s.park.high(n(item.heightM));
      case 'spot':
        return item.deckM !== null ? s.park.deck(n(item.deckM)) : '';
      case 'line': {
        let len = 0;
        for (let i = 1; i < item.points.length; i++) {
          const a = item.points[i - 1];
          const b = item.points[i];
          len += Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
        }
        return s.park.length(n(len));
      }
      case 'wall':
        return s.pb.size(n(item.widthM), n(item.heightM));
      case 'field':
        return `${s.pb.size(n(item.field.widthM), n(item.field.lengthM))} · ${s.pb.pieces(item.field.pieces.length)}`;
      case 'fence':
        return '';
    }
  }

  protected link(item: ParkItem): { path: string[]; label: string } {
    const o = this.si.s().park.open;
    switch (item.type) {
      case 'palm':
        return { path: ['/build/palms', item.id], label: o.palm };
      case 'wall':
        return { path: ['/build/walls', item.id], label: o.wall };
      case 'field':
        return item.kind === 'house'
          ? { path: ['/build/houses', item.id], label: o.house }
          : { path: ['/build/paintball', item.id], label: o.field };
      default:
        return { path: ['/build/elements', item.id, 'file'], label: o.element };
    }
  }

  protected isLine(item: ParkItem): boolean {
    return item.type === 'line';
  }
}
