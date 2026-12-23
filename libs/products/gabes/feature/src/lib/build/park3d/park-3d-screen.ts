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
  canTurn,
  connectLine,
  type CourseElement,
  deleteElement,
  type ElementKind,
  CROWN_STATES,
  type CrownState,
  freeSpot,
  GAME_KINDS,
  LINE_KINDS,
  nextPalmCode,
  type Palm,
  palmUsers,
  type PlanPoint,
  resizeElement,
  roundPoint,
  SITE_KINDS,
  SIZE_LIMITS,
  type SizeDim,
  sizeDims,
  sizeOf,
  turnElement,
  turnOf,
  withoutPalm,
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
  LAYOUT_KINDS,
  layoutOf,
  moveElementTo,
  newHouse,
  newPaintballField,
  normalizeField,
  type ParkItem,
  parkModel,
} from '@ah/products/gabes/domain/scene';
import { AhButton, AhFoldSection, AhNumberField } from '@ah/ui';
import { BuildI18n } from '../build-i18n';
import { BuildStore } from '../build-store';
import {
  EditHistory,
  historyStoreOf,
  typingIn,
  undoKey,
  undoShelfKey,
  type StepOutcome,
} from '../shared/edit-history';
import { UndoBar } from '../shared/undo-bar';
import { KIND_ICONS, PALM_ICON } from '../shared/kind-icon';
import { DropTray, type TrayGroup, type TrayItem } from '../three-d/drop-tray';
import type { SceneContent } from '../three-d/park-scene';
import { SceneI18n } from '../three-d/scene-i18n';
import { type SceneKey, SceneView } from '../three-d/scene-view';
import { PageLead } from '../help/page-lead';

const NUDGE_M = 0.5;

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
  imports: [
    PageLead,
    AhButton,
    AhFoldSection,
    AhNumberField,
    DropTray,
    RouterLink,
    SceneView,
    UndoBar,
  ],
  host: { '(document:keydown)': 'onKey($event)' },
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
  /** Undo and redo for everything this page changes. */
  protected readonly history = new EditHistory(historyStoreOf(this.store));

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
  /** What the selected element can do: turn, and be sized. */
  protected readonly turnable = computed(() => {
    const e = this.selectedElement();
    return (
      !!e && this.store.canManage() && (LAYOUT_KINDS.has(e.kind) || canTurn(e))
    );
  });
  protected readonly size = computed(() => {
    const e = this.selectedElement();
    return e ? sizeOf(e) : null;
  });
  /** Which sides of its size the selected element's kind sets. */
  protected readonly dims = computed<readonly SizeDim[]>(() => {
    const e = this.selectedElement();
    return e ? sizeDims(e.kind) : [];
  });
  protected readonly sizeNote = computed(() => {
    const e = this.selectedElement();
    const n = this.si.s().park.sizeNotes;
    return e &&
      (e.kind === 'tower' || e.kind === 'platform' || e.kind === 'stairs')
      ? n[e.kind]
      : '';
  });
  protected readonly selectedPalm = computed(() => {
    const id = this.selectedId();
    return id ? (this.store.state().palms.get(id) ?? null) : null;
  });
  protected readonly crowns = CROWN_STATES;
  /** A palm's measurements, as the palm page has them. */
  protected readonly palmNumbers = [
    { key: 'heightM', label: 'height', max: 40, step: 0.1 },
    { key: 'circumferenceBaseCm', label: 'circBase', max: 600, step: 1 },
    { key: 'circumferenceAttachCm', label: 'circAttach', max: 600, step: 1 },
    { key: 'attachHeightM', label: 'attachHeight', max: 30, step: 0.1 },
    { key: 'leanDeg', label: 'lean', max: 30, step: 0.5 },
    { key: 'leanTowardDeg', label: 'leanToward', max: 359, step: 5 },
  ] as const;
  protected readonly facing = computed(() => {
    const e = this.selectedElement();
    if (!e) return 0;
    return LAYOUT_KINDS.has(e.kind) ? layoutOf(e).turnDeg : turnOf(e);
  });
  protected readonly sizeLimits = SIZE_LIMITS;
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
    // The history stays on the phone, for this person: still there after a reload.
    effect(() =>
      this.history.attach(undoShelfKey('park-3d', this.store.who())),
    );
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
      await this.history.track(s.added(palm.code), (save) => save.palm(palm));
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
      const placed = { ...e, at: roundPoint(spot) };
      await this.history.track(s.added(e.code), (save) => save.element(placed));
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
    await this.history.track(s.added(e.code), (save) => save.element(e));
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
    await this.history.track(s.connected(line.code, item.code), (save) =>
      save.element(next),
    );
    this.selectedId.set(line.id);
    this.message.set(s.connected(line.code, item.code));
  }

  protected async dropped(ev: { id: string; at: PlanPoint }): Promise<void> {
    const s = this.si.s().park;
    const palm = this.store.state().palms.get(ev.id);
    if (palm) {
      await this.history.track(s.moved(palm.code), (save) =>
        save.palm({ ...palm, at: roundPoint(ev.at) }),
      );
      this.message.set(s.moved(palm.code));
      return;
    }
    const e = this.store.state().elements.get(ev.id);
    if (!e) return;
    await this.history.track(s.moved(e.code), (save) =>
      save.element(moveElementTo(e, ev.at)),
    );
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
      void this.turn(15);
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

  /** Turns the selected element (a field or house turns its layout). */
  protected async turn(by: number): Promise<void> {
    const e = this.selectedElement();
    if (!e || !this.turnable()) return;
    const s = this.si.s().park;
    const next = LAYOUT_KINDS.has(e.kind)
      ? (() => {
          const f = layoutOf(e);
          return {
            ...e,
            field: normalizeField({ ...f, turnDeg: f.turnDeg + by }),
          };
        })()
      : turnElement(e, by);
    await this.history.track(s.turned(e.code), (save) => save.element(next));
    this.message.set(s.turned(e.code));
  }

  /** Sets the selected building's or gate's size. */
  protected async setSize(
    key: 'widthM' | 'depthM' | 'heightM',
    value: number | null,
  ): Promise<void> {
    const e = this.selectedElement();
    if (!e || value === null || !this.store.canManage()) return;
    const next = resizeElement(e, { [key]: value });
    if (JSON.stringify(next.size) === JSON.stringify(sizeOf(e))) return;
    const s = this.si.s().park;
    await this.history.track(
      s.resized(e.code),
      (save) => save.element(next),
      `size:${e.id}:${key}`,
    );
  }

  /** Sets one of the selected palm's measurements (empty: not measured). */
  protected async setPalm(
    key: (typeof this.palmNumbers)[number]['key'],
    value: number | null,
  ): Promise<void> {
    const p = this.selectedPalm();
    if (!p || !this.store.canManage() || p[key] === value) return;
    const next: Palm = { ...p, [key]: value };
    const said = this.si.s().park.palmSaved(p.code);
    await this.history.track(
      said,
      (save) => save.palm(next),
      `palm:${p.id}:${key}`,
    );
  }

  protected async setCrown(crown: CrownState): Promise<void> {
    const p = this.selectedPalm();
    if (!p || !this.store.canManage() || p.crown === crown) return;
    const said = this.si.s().park.palmSaved(p.code);
    await this.history.track(said, (save) => save.palm({ ...p, crown }));
    this.message.set(said);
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
    const at = new Date().toISOString();
    const palm = this.store.state().palms.get(id);
    if (palm) {
      const users = palmUsers(palm, this.store.state().elements.values());
      if (users.some((e) => e.stage === 'handed-over')) {
        this.message.set(s.handedOver);
        return;
      }
      await this.history.track(s.removed(palm.code), async (save) => {
        for (const e of users) await save.element(withoutPalm(e, palm.id));
        await save.palm({ ...palm, deletedAt: at });
      });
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
    const changed = deleteElement(e, this.store.elements(), at);
    await this.history.track(s.removed(e.code), async (save) => {
      for (const c of changed) await save.element(c);
    });
    this.selectedId.set(null);
    this.message.set(s.removed(e.code));
  }

  protected async undo(): Promise<void> {
    this.said(await this.history.undo(), 'undone');
  }

  protected async redo(): Promise<void> {
    this.said(await this.history.redo(), 'redone');
  }

  private said(r: StepOutcome | null, how: 'undone' | 'redone'): void {
    const v = this.si.s().view;
    if (r)
      this.message.set(
        r.done ? v[how](r.label) : v.changedSince(r.label.replace(/\.$/, '')),
      );
    this.dropMissingSelection();
  }

  private dropMissingSelection(): void {
    const id = this.selectedId();
    if (id && !this.items().has(id)) this.selectedId.set(null);
  }

  /** Ctrl+Z and Ctrl+Y (⌘ on a Mac), outside a text field. */
  protected onKey(ev: KeyboardEvent): void {
    const k = undoKey(ev);
    if (!k || typingIn(ev.target) || !this.store.canManage()) return;
    ev.preventDefault();
    void (k === 'undo' ? this.undo() : this.redo());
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
      case 'palm': {
        const out = [s.park.high(n(item.heightM))];
        if (item.leanDeg > 0) {
          const toward = this.store.state().palms.get(item.id)?.leanTowardDeg;
          out.push(
            toward === null || toward === undefined
              ? s.park.leansBy(n(item.leanDeg))
              : s.park.leans(n(item.leanDeg), this.i18n.n(toward, 0)),
          );
        }
        if (item.crown !== 'unknown') {
          out.push(s.park.crownIs(this.i18n.t().palms.crowns[item.crown]));
        }
        return out.join(' · ');
      }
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
        return { path: ['/site/palms', item.id], label: o.palm };
      case 'wall':
        return { path: ['/site/walls', item.id], label: o.wall };
      case 'field':
        return item.kind === 'house'
          ? { path: ['/site/houses', item.id], label: o.house }
          : { path: ['/site/paintball', item.id], label: o.field };
      default:
        return { path: ['/site/elements', item.id, 'file'], label: o.element };
    }
  }

  protected isLine(item: ParkItem): boolean {
    return item.type === 'line';
  }
}
