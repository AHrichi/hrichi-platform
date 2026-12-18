import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  deleteElement,
  freeSpot,
  type PlanPoint,
} from '@ah/products/gabes/domain';
import {
  duplicatePiece,
  EXTEND_TURNS,
  type ExtendTurn,
  extendWall,
  FIELD_LIMITS,
  FIELD_MAX_PIECES,
  FIELD_STYLES,
  type FieldCheck,
  fieldChecks,
  fieldMaterials,
  type FieldPiece,
  type FieldStyle,
  fitOpening,
  flipDoor,
  freeEnds,
  isDoorway,
  isWall,
  type LayoutUse,
  layoutOf,
  movePiece,
  newPiece,
  normalizeField,
  type Opening,
  type PaintballField,
  type PieceKind,
  pieceId,
  PROP_KINDS,
  removePiece,
  ROOF_KINDS,
  type RoofKind,
  shiftPieces,
  stampTemplate,
  type StructureTemplateId,
  structuresFor,
  structureOf,
  type Team,
  TURN_STEP_DEG,
  turnPiece,
  unlinkPiece,
  updatePiece,
  WALL_KINDS,
  WALL_MATERIALS,
  type WallEndName,
  type WallKind,
  type WallMaterial,
} from '@ah/products/gabes/domain/scene';
import {
  AhBadge,
  AhButton,
  AhFoldSection,
  AhNumberField,
  AhSegmentedControl,
  AhTabs,
  type AhTabItem,
} from '@ah/ui';
import { map } from 'rxjs';
import { BuildI18n } from '../build-i18n';
import { BuildStore } from '../build-store';
import { DropTray, type TrayGroup, type TrayItem } from '../three-d/drop-tray';
import type { DragPreview, SceneContent } from '../three-d/park-scene';
import { SceneI18n } from '../three-d/scene-i18n';
import { UndoBar } from '../shared/undo-bar';
import {
  localShelf,
  sameRecord,
  UNDO_KEEP_MS,
  typingIn,
  undoKey,
  undoShelfKey,
} from '../shared/edit-history';
import { type SceneKey, SceneView } from '../three-d/scene-view';
import { PIECE_ICONS, STRUCTURE_ICONS } from './piece-icons';

type Tab = 'piece' | 'field' | 'checks' | 'materials';
const TABS: readonly Tab[] = ['piece', 'field', 'checks', 'materials'];
const SAVE_MS = 600;
const NUDGE_M = 0.1;
const UNDO_DEPTH = 30;
const TEAM_KINDS: ReadonlySet<PieceKind> = new Set<PieceKind>([
  'flag',
  'start-box',
]);

/**
 * One paintball field's designer (ADR-0037, paintball addendum): the
 * field in 3D, with a tray of walls, cover and ready-made structures to
 * drag onto it. Dragging a piece moves it and every wall joined to it; a
 * wall end let go near another's joins them. The selected piece's sizes,
 * holes, turn and joins are edited beside the view, with buttons for
 * everything the pointer does. Changes save as they are made, on the
 * field's element, so they sync like the rest of the park.
 *
 * A house (ADR-0037, house addendum) opens in the same designer: house
 * walls, ready-made rooms and inner walls in the tray, the plot and roof
 * instead of the netting, and a house's checks and list.
 */
@Component({
  selector: 'ga-field-editor',
  imports: [
    AhBadge,
    AhButton,
    AhFoldSection,
    AhNumberField,
    AhSegmentedControl,
    AhTabs,
    DropTray,
    RouterLink,
    SceneView,
    UndoBar,
  ],
  host: { '(document:keydown)': 'onKey($event)' },
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './field-editor.html',
  styleUrls: ['../build.scss', './paintball.scss'],
})
export class FieldEditor {
  protected readonly i18n = inject(BuildI18n);
  protected readonly si = inject(SceneI18n);
  protected readonly store = inject(BuildStore);
  private readonly router = inject(Router);
  private readonly view = viewChild(SceneView);
  private readonly id = toSignal(
    inject(ActivatedRoute).paramMap.pipe(map((p) => p.get('fieldId') ?? '')),
    { initialValue: '' },
  );

  protected readonly element = computed(
    () => this.store.state().elements.get(this.id()) ?? null,
  );
  protected readonly isField = computed(() => {
    const k = this.element()?.kind;
    return k === 'paintball-field' || k === 'house';
  });
  /** What the layout is for: a field, or a house (its own words and tray). */
  protected readonly use = computed<LayoutUse>(() =>
    this.element()?.kind === 'house' ? 'house' : 'paintball',
  );
  protected readonly house = computed(() => this.use() === 'house');
  /** The designer's words: a field's, with a house's in their place. */
  protected readonly copy = computed(() => {
    const s = this.si.s();
    if (!this.house()) return s.pb;
    const h = s.house;
    return {
      ...s.pb,
      title: h.title,
      back: h.back,
      notFound: h.notFound,
      untitled: h.untitled,
      readOnly: h.readOnly,
      tabs: h.tabs,
      kinds: { ...s.pb.kinds, ...h.kinds },
      field: { ...s.pb.field, ...h.field },
      checks: { ...s.pb.checks, ...h.checks },
      nothing: h.nothing,
      tooMany: h.tooMany,
      checksNote: h.checksNote,
      listNote: h.listNote,
      remove2: h.remove2,
      confirmDelete: h.confirmDelete,
      list3d: h.list3d,
    };
  });
  /** Where the crumbs lead back to. */
  protected readonly listLink = computed(() =>
    this.house() ? '/build/houses' : '/build/paintball',
  );
  protected readonly draft = signal<PaintballField | null>(null);
  protected readonly name = signal('');
  protected readonly saving = signal(false);
  private loadedId = '';
  private timer: ReturnType<typeof setTimeout> | null = null;
  /** Layouts to go back to, and (after an undo) forward to again. */
  private history: PaintballField[] = [];
  private future: PaintballField[] = [];
  protected readonly canUndo = signal(false);
  protected readonly canRedo = signal(false);

  protected readonly tab = signal<Tab>('piece');
  protected readonly selectedId = signal<string | null>(null);
  protected readonly marked = signal<readonly string[]>([]);
  protected readonly message = signal('');
  protected readonly extendKind = signal<WallKind>('solid');
  protected readonly confirming = signal(false);

  protected readonly limits = FIELD_LIMITS;
  protected readonly wallKinds = WALL_KINDS;
  protected readonly materials = WALL_MATERIALS;
  protected readonly turns = EXTEND_TURNS;
  protected readonly icons = PIECE_ICONS;

  protected readonly canEdit = computed(
    () => this.store.canManage() && this.isField(),
  );

  protected readonly content = computed<SceneContent>(() => ({
    mode: 'field',
    field: this.draft() ?? normalizeField(null),
  }));
  protected readonly roofOptions = computed(() => {
    const r = this.si.s().house.roofs;
    return ROOF_KINDS.map((value) => ({ value, label: r[value] }));
  });

  protected readonly selected = computed(() => {
    const id = this.selectedId();
    return this.draft()?.pieces.find((p) => p.id === id) ?? null;
  });
  protected readonly joinedCount = computed(() => {
    const d = this.draft();
    const s = this.selected();
    return d && s ? structureOf(d, s.id).size - 1 : 0;
  });
  protected readonly freeEndsOfSelected = computed<readonly WallEndName[]>(
    () => {
      const d = this.draft();
      const s = this.selected();
      if (!d || !s || !isWall(s.kind)) return [];
      return freeEnds(d)
        .filter((e) => e.pieceId === s.id)
        .map((e) => e.end);
    },
  );

  protected readonly checks = computed<readonly FieldCheck[]>(() => {
    const d = this.draft();
    return d ? fieldChecks(d) : [];
  });
  protected readonly list = computed(() => {
    const d = this.draft();
    return d ? fieldMaterials(d) : null;
  });
  protected readonly propList = computed(() => {
    const m = this.list();
    if (!m) return [];
    return PROP_KINDS.filter((k) => (m.props[k] ?? 0) > 0).map((k) => ({
      kind: k,
      n: m.props[k] ?? 0,
    }));
  });

  protected readonly tabs = computed<readonly AhTabItem<Tab>[]>(() => {
    const p = this.copy();
    const n = this.checks().filter(
      (c) => c.level === 'bad' || c.level === 'warn',
    ).length;
    return TABS.map((id) => ({
      id,
      label: p.tabs[id],
      ...(id === 'checks' && n > 0 ? { count: n } : {}),
    }));
  });

  protected readonly trayGroups = computed<readonly TrayGroup[]>(() => {
    const g = this.copy().groups;
    // A house is built of walls: no bunkers or team pieces.
    if (this.house()) {
      return [
        { id: 'walls', label: g.walls },
        { id: 'build', label: g.build },
      ];
    }
    return [
      { id: 'walls', label: g.walls },
      { id: 'build', label: g.build },
      { id: 'cover', label: g.cover },
      { id: 'teams', label: g.teams },
    ];
  });
  protected readonly trayItems = computed<readonly TrayItem[]>(() => {
    const p = this.copy();
    const house = this.house();
    const kinds = house ? WALL_KINDS : [...WALL_KINDS, ...PROP_KINDS];
    const pieces: TrayItem[] = kinds.map((k) => ({
      id: k,
      label: p.kinds[k],
      icon: PIECE_ICONS[k],
      group: isWall(k) ? 'walls' : TEAM_KINDS.has(k) ? 'teams' : 'cover',
    }));
    const built: TrayItem[] = structuresFor(this.use()).map((t) => ({
      id: `tpl:${t}`,
      label: p.structures[t],
      icon: STRUCTURE_ICONS[t],
      group: 'build',
    }));
    return [...pieces, ...built];
  });

  protected readonly styleOptions = computed(() => {
    const p = this.copy();
    return FIELD_STYLES.map((value) => ({ value, label: p.styles[value] }));
  });
  protected readonly teamOptions = computed(() => {
    const p = this.copy();
    return (['a', 'b'] as const).map((value) => ({
      value,
      label: p.teams[value],
    }));
  });

  /** Both teams' pieces, then the rest, for the list under the view. */
  protected readonly pieceList = computed(() => {
    const p = this.copy();
    return (this.draft()?.pieces ?? []).map((piece, i) => ({
      piece,
      label: `${i + 1}. ${p.kinds[piece.kind]}${piece.team ? ` (${p.teams[piece.team]})` : ''}`,
    }));
  });

  protected readonly movable = (id: string) =>
    this.canEdit() && !!this.draft()?.pieces.some((p) => p.id === id);

  protected readonly dragTo = (
    id: string,
    to: PlanPoint,
  ): DragPreview | null => {
    const d = this.draft();
    if (!d) return null;
    const r = movePiece(d, id, to);
    const moved = r.field.pieces.find((p) => p.id === id);
    if (!moved) return null;
    return {
      ids: [...structureOf(d, id)],
      at: { x: moved.x, y: moved.y },
      snapped: !!r.joined || !!r.butts,
    };
  };

  constructor() {
    effect(() => {
      const e = this.element();
      if (!e) return;
      untracked(() => {
        if (this.timer && this.loadedId === e.id) return;
        const fresh = this.loadedId !== e.id;
        if (fresh) {
          this.selectedId.set(null);
          this.history = [];
          this.future = [];
          this.canUndo.set(false);
          this.canRedo.set(false);
        }
        this.loadedId = e.id;
        this.draft.set(layoutOf(e));
        if (fresh) this.bringBack(e.id);
        this.name.set(e.name);
      });
    });
    effect((onCleanup) => {
      if (!this.message()) return;
      const t = setTimeout(() => this.message.set(''), 6000);
      onCleanup(() => clearTimeout(t));
    });
    inject(DestroyRef).onDestroy(() => {
      if (this.timer) void this.flush();
    });
  }

  // ------------------------------------------------------------ saving --

  private change(next: PaintballField, remember = true): void {
    if (!this.canEdit()) return;
    const before = this.draft();
    if (remember && before) {
      this.history = [...this.history.slice(-(UNDO_DEPTH - 1)), before];
      this.future = [];
      this.canUndo.set(true);
      this.canRedo.set(false);
    }
    this.draft.set(next);
    this.later();
    this.keep();
  }

  // ------------------------------------------ kept after a reload --

  private readonly shelf = localShelf();

  private shelfKey(): string | null {
    return undoShelfKey(`field:${this.loadedId}`, this.store.who());
  }

  /** Keeps this layout's undo history on the phone. */
  private keep(): void {
    const key = this.shelfKey();
    const now = this.draft();
    if (!key || !this.shelf || !now) return;
    this.shelf.save(
      key,
      JSON.stringify({
        v: 1,
        at: Date.now(),
        now,
        history: this.history,
        future: this.future,
      }),
    );
  }

  /**
   * Brings back the history kept for this layout, if the layout is still
   * as it was left (nobody changed it since) and it is under a week old.
   */
  private bringBack(id: string): void {
    const key = undoShelfKey(`field:${id}`, this.store.who());
    const text = key && this.shelf ? this.shelf.load(key) : null;
    if (!text) return;
    try {
      const kept = JSON.parse(text) as {
        v?: number;
        at?: number;
        now?: unknown;
        history?: unknown;
        future?: unknown;
      };
      const fresh =
        kept.v === 1 &&
        typeof kept.at === 'number' &&
        Date.now() - kept.at < UNDO_KEEP_MS &&
        Array.isArray(kept.history) &&
        Array.isArray(kept.future) &&
        sameRecord(kept.now, this.draft());
      if (!fresh) return;
      const ok = (x: unknown[]) =>
        x
          .filter((f) => typeof f === 'object' && f !== null)
          .map((f) => normalizeField(f as PaintballField))
          .slice(-UNDO_DEPTH);
      this.history = ok(kept.history as unknown[]);
      this.future = ok(kept.future as unknown[]);
      this.canUndo.set(this.history.length > 0);
      this.canRedo.set(this.future.length > 0);
    } catch {
      // Not readable: start afresh.
    }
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
    const field = this.draft();
    if (!e || !field) return;
    await this.store.record('element.saved', {
      ...e,
      name: this.name().trim(),
      field,
    });
    this.saving.set(false);
  }

  protected undo(): void {
    const last = this.history.at(-1);
    const now = this.draft();
    if (!last || !now || !this.canEdit()) return;
    this.history = this.history.slice(0, -1);
    this.future = [...this.future, now];
    this.stepTo(last, this.si.s().view.undone(''));
  }

  protected redo(): void {
    const next = this.future.at(-1);
    const now = this.draft();
    if (!next || !now || !this.canEdit()) return;
    this.future = this.future.slice(0, -1);
    this.history = [...this.history, now];
    this.stepTo(next, this.si.s().view.redone(''));
  }

  private stepTo(field: PaintballField, said: string): void {
    this.canUndo.set(this.history.length > 0);
    this.canRedo.set(this.future.length > 0);
    this.change(field, false);
    this.message.set(said.trim());
    if (!field.pieces.some((p) => p.id === this.selectedId())) {
      this.selectedId.set(null);
    }
  }

  /** Ctrl+Z and Ctrl+Y (⌘ on a Mac), outside a text field. */
  protected onKey(ev: KeyboardEvent): void {
    const k = undoKey(ev);
    if (!k || typingIn(ev.target) || !this.canEdit()) return;
    ev.preventDefault();
    if (k === 'undo') this.undo();
    else this.redo();
  }

  protected setName(value: string): void {
    if (!this.canEdit()) return;
    this.name.set(value);
    this.later();
  }

  // ------------------------------------------------------------ adding --

  protected trayDrop(ev: {
    id: string;
    clientX: number;
    clientY: number;
  }): void {
    const at = this.view()?.groundAt(ev.clientX, ev.clientY);
    if (at) this.add(ev.id, at);
  }

  protected trayTap(id: string): void {
    const d = this.draft();
    const centre = this.view()?.centre() ?? { x: 0, y: 0 };
    const taken = (d?.pieces ?? []).map((p) => ({ x: p.x, y: p.y }));
    this.add(id, freeSpot(centre, taken, 1.6), false);
  }

  /** Puts a piece or a ready-made structure on the field at `at`. */
  private add(id: string, at: PlanPoint, snap = true): void {
    const d = this.draft();
    if (!d || !this.canEdit()) return;
    const p = this.copy();
    if (d.pieces.length >= FIELD_MAX_PIECES) {
      this.message.set(this.copy().tooMany(FIELD_MAX_PIECES));
      return;
    }
    const spot = { x: round1(at.x), y: round1(at.y) };
    if (id.startsWith('tpl:')) {
      const t = id.slice(4) as StructureTemplateId;
      const r = stampTemplate(d, t, spot);
      this.change(r.field);
      this.selectedId.set(r.ids[0] ?? null);
      this.message.set(p.added(p.structures[t]));
      this.tab.set('piece');
      return;
    }
    const kind = id as PieceKind;
    const team: Team | null = TEAM_KINDS.has(kind)
      ? spot.y > 0
        ? 'b'
        : 'a'
      : null;
    const piece = newPiece(pieceId(d), kind, spot, 0, team, d.use);
    const placed = { ...d, pieces: [...d.pieces, piece] };
    const r = snap
      ? movePiece(placed, piece.id, spot)
      : { field: placed, joined: null };
    this.change(r.field);
    this.selectedId.set(piece.id);
    this.tab.set('piece');
    this.message.set(
      p.added(p.kinds[kind]) +
        (r.joined ? ' ' + p.joined : r.butts ? ' ' + p.butted : ''),
    );
  }

  // --------------------------------------------------------- in the view --

  protected picked(ev: { id: string | null }): void {
    this.selectedId.set(ev.id);
    this.marked.set([]);
    if (ev.id) this.tab.set('piece');
  }

  protected dropped(ev: { id: string; at: PlanPoint }): void {
    const d = this.draft();
    if (!d) return;
    const r = movePiece(d, ev.id, ev.at);
    this.change(r.field);
    this.selectedId.set(ev.id);
    const p = this.copy();
    if (r.joined) this.message.set(p.joined);
    else if (r.butts) this.message.set(p.butted);
  }

  protected keyed(key: SceneKey): void {
    const s = this.selected();
    if (!s) return;
    switch (key) {
      case 'left':
        return this.nudge(-NUDGE_M, 0);
      case 'right':
        return this.nudge(NUDGE_M, 0);
      case 'up':
        return this.nudge(0, NUDGE_M);
      case 'down':
        return this.nudge(0, -NUDGE_M);
      case 'turn':
        return this.turn(TURN_STEP_DEG);
      case 'delete':
        return this.remove();
    }
  }

  // ---------------------------------------------------- the selected piece --

  protected nudge(dx: number, dy: number): void {
    const d = this.draft();
    const s = this.selected();
    if (!d || !s) return;
    this.change(shiftPieces(d, structureOf(d, s.id), dx, dy));
  }

  protected turn(by: number): void {
    const d = this.draft();
    const s = this.selected();
    if (!d || !s) return;
    this.change(turnPiece(d, s.id, by));
  }

  protected setTurn(value: number | null): void {
    const s = this.selected();
    if (s && value !== null) this.turn(value - s.turnDeg);
  }

  protected setSize(
    key: 'lengthM' | 'heightM' | 'depthM',
    value: number | null,
  ): void {
    const d = this.draft();
    const s = this.selected();
    if (!d || !s || value === null) return;
    this.change(updatePiece(d, { ...s, [key]: value }));
  }

  protected setMaterial(m: WallMaterial): void {
    const d = this.draft();
    const s = this.selected();
    if (d && s) this.change(updatePiece(d, { ...s, material: m }));
  }

  protected setTeam(team: Team): void {
    const d = this.draft();
    const s = this.selected();
    if (d && s) this.change(updatePiece(d, { ...s, team }));
  }

  protected setKind(kind: WallKind): void {
    const d = this.draft();
    const s = this.selected();
    if (!d || !s || !isWall(s.kind)) return;
    // A wall changed to another kind keeps its run, takes that kind's holes.
    const ready = newPiece(s.id, kind, s, s.turnDeg, null, d.use);
    const full = newPiece(s.id, 'solid', s, 0, null, d.use).heightM;
    this.change(
      updatePiece(d, {
        ...s,
        kind,
        openings: ready.openings.map((o) => fitOpening(o, s)),
        heightM:
          kind === 'half'
            ? ready.heightM
            : s.kind === 'half'
              ? full
              : s.heightM,
        material:
          kind === 'mesh'
            ? 'mesh'
            : s.material === 'mesh'
              ? 'plywood'
              : s.material,
      }),
    );
  }

  protected setOpening(
    index: number,
    key: keyof Opening,
    value: number | null,
  ): void {
    const d = this.draft();
    const s = this.selected();
    if (!d || !s || value === null) return;
    const openings = s.openings.map((o, i) =>
      i === index ? { ...o, [key]: value } : o,
    );
    this.change(updatePiece(d, { ...s, openings }));
  }

  /** Hangs a door from its other side, or makes it open the other way. */
  protected flipOpening(index: number, what: 'hinge' | 'swing'): void {
    const d = this.draft();
    const s = this.selected();
    if (!d || !s || !s.openings[index]) return;
    const openings = s.openings.map((o, i) =>
      i === index ? flipDoor(o, what) : o,
    );
    this.change(updatePiece(d, { ...s, openings }));
  }

  protected readonly isDoorway = isDoorway;

  protected addOpening(): void {
    const d = this.draft();
    const s = this.selected();
    if (!d || !s || s.openings.length >= 4) return;
    // A house's window is a house's size; a field's is a shooting hole.
    const o = fitOpening(
      d.use === 'house'
        ? { widthM: 1.2, heightM: 1.2, sillM: 0.9, offsetM: 0 }
        : { widthM: 0.8, heightM: 0.6, sillM: 1, offsetM: 0 },
      s,
    );
    this.change(updatePiece(d, { ...s, openings: [...s.openings, o] }));
  }

  protected removeOpening(index: number): void {
    const d = this.draft();
    const s = this.selected();
    if (!d || !s) return;
    this.change(
      updatePiece(d, {
        ...s,
        openings: s.openings.filter((_, i) => i !== index),
      }),
    );
  }

  protected unlink(): void {
    const d = this.draft();
    const s = this.selected();
    if (!d || !s) return;
    this.change(unlinkPiece(d, s.id));
    this.message.set(this.copy().unlinked);
  }

  protected extend(end: WallEndName, turn: ExtendTurn): void {
    const d = this.draft();
    const s = this.selected();
    if (!d || !s) return;
    const r = extendWall(d, { pieceId: s.id, end }, this.extendKind(), turn);
    if (!r) return;
    this.change(r.field);
    this.selectedId.set(r.piece.id);
    const p = this.copy();
    this.message.set(p.extended(p.kinds[r.piece.kind]));
  }

  protected duplicate(): void {
    const d = this.draft();
    const s = this.selected();
    if (!d || !s) return;
    const r = duplicatePiece(d, s.id);
    this.change(r.field);
    this.selectedId.set(r.ids[0] ?? s.id);
    this.message.set(this.copy().duplicated);
  }

  protected remove(): void {
    const d = this.draft();
    const s = this.selected();
    if (!d || !s) return;
    this.change(removePiece(d, s.id));
    this.selectedId.set(null);
    const p = this.copy();
    this.message.set(p.removed(p.kinds[s.kind]));
  }

  protected select(piece: FieldPiece): void {
    this.selectedId.set(piece.id);
    this.marked.set([]);
    this.tab.set('piece');
  }

  protected showCheck(c: FieldCheck): void {
    this.marked.set(c.pieceIds);
    this.selectedId.set(c.pieceIds[0] ?? null);
  }

  // -------------------------------------------------------------- the field --

  protected setField(
    key: 'widthM' | 'lengthM' | 'bufferM' | 'netHeightM' | 'turnDeg',
    value: number | null,
  ): void {
    const d = this.draft();
    if (!d || value === null) return;
    this.change(normalizeField({ ...d, [key]: value }));
  }

  protected setRoof(roof: RoofKind): void {
    const d = this.draft();
    if (d) this.change({ ...d, roof });
  }

  protected setStyle(style: FieldStyle): void {
    const d = this.draft();
    if (d) this.change({ ...d, style });
  }

  protected async deleteField(): Promise<void> {
    const e = this.element();
    if (!e || !this.canEdit()) return;
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    for (const changed of deleteElement(
      e,
      this.store.elements(),
      new Date().toISOString(),
    )) {
      await this.store.record('element.saved', changed);
    }
    await this.router.navigate([this.listLink()]);
  }

  protected n(v: number, digits = 2): string {
    return this.i18n.n(v, digits);
  }

  protected isWall = isWall;
  protected isTeam(kind: PieceKind): boolean {
    return TEAM_KINDS.has(kind);
  }
}

function round1(v: number): number {
  return Math.round(v * 10) / 10;
}
