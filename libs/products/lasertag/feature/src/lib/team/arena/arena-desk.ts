import { computed, inject, Injectable, signal } from '@angular/core';
import {
  ARENA_LIMITS,
  type ArenaPlan,
  type Door,
  FIRST_VENUE_SLUG,
  type MapSize,
  type Piece,
  type Point,
  type Roof,
  type SavedArena,
  storedPlan,
} from '@ah/products/lasertag/domain';
import {
  addPiece,
  copyPiece,
  doorFor,
  evened,
  fillArena,
  freePlace,
  indexOf,
  isFair,
  mostPlayers,
  moveBase,
  quarterTurn,
  READY_MADE_ARENAS,
  removePiece,
  replacePiece,
  resized,
  samePlan,
  stepPiece,
  type Team,
  toggleDoor,
} from '@ah/products/lasertag/domain/arena';
import { BarqSession, type Problem, problemOf } from '../../state/barq-session';
import { kept } from '../kept';

/** What is picked on the drawing: a piece, or a team's base. */
export type Picked = Piece | Team | null;

/** A drawing, and which saved one it is, if any. */
interface Sheet {
  readonly id: string | null;
  readonly plan: ArenaPlan;
}

interface Draft extends Sheet {
  /** How many people it is drawn for, both teams together. */
  readonly players: number;
  readonly fair: boolean;
}

const UNDO_STEPS = 100;
/** The most any arena here takes, both teams together. */
export const MOST_PLAYERS = 48;
const [STARTER] = READY_MADE_ARENAS;
const FIRST: Draft = {
  id: null,
  plan: STARTER.plan,
  players: STARTER.players,
  fair: true,
};

function readDraft(stored: unknown): Draft {
  const from = (stored ?? {}) as Partial<Draft>;
  // A name being typed may be empty for a moment; the drawing is still good.
  const named = from.plan && {
    ...from.plan,
    name: from.plan.name || FIRST.plan.name,
  };
  const plan = storedPlan(JSON.stringify(named ?? null));
  if (!plan) return FIRST;
  const players = Number(from.players);
  return {
    id: typeof from.id === 'string' ? from.id : null,
    plan,
    players: Number.isInteger(players) && players >= 2 ? players : 12,
    fair: from.fair !== false,
  };
}

/**
 * The arena someone is drawing (ADR-0070), shared by the Arena pages: the
 * drawing, what is picked on it, undo and redo, and the venue's saved ones.
 * It is kept on this device at every change, so a closed tab loses nothing;
 * opening another drawing is a step too, and undo brings the old one back.
 */
@Injectable({ providedIn: 'root' })
export class ArenaDesk {
  private readonly session = inject(BarqSession);
  private readonly store = kept('arena', readDraft);
  private readonly past = signal<readonly Sheet[]>([]);
  private readonly future = signal<readonly Sheet[]>([]);

  readonly slug = FIRST_VENUE_SLUG;
  private readonly draft = this.store.value.asReadonly();
  readonly plan = computed(() => this.draft().plan);
  readonly players = computed(() => this.draft().players);
  readonly fair = computed(() => this.draft().fair);
  readonly canUndo = computed(() => this.past().length > 0);
  readonly canRedo = computed(() => this.future().length > 0);

  private readonly choice = signal<Picked>(null);
  /** What is picked, as long as it is still on the drawing. */
  readonly picked = computed<Picked>(() => {
    const choice = this.choice();
    return choice === null || typeof choice === 'string'
      ? choice
      : (this.plan().pieces[indexOf(this.plan(), choice)] ?? null);
  });

  readonly saved = signal<readonly SavedArena[] | null>(null);
  readonly busy = signal(false);
  readonly problem = signal<Problem | null>(null);
  /** The saved drawing this one is a version of. */
  readonly original = computed(
    () => this.saved()?.find((a) => a.id === this.draft().id) ?? null,
  );
  readonly changed = computed(() => {
    const original = this.original();
    return !original || !samePlan(original.plan, this.plan());
  });

  /** Whether the venue's team is signed in: they can save. */
  readonly team = computed(() =>
    this.session.staffVenues().some((s) => s.venue === this.slug),
  );
  readonly manager = computed(() =>
    this.session
      .staffVenues()
      .some((s) => s.venue === this.slug && s.role === 'manager'),
  );

  private keep(next: Partial<Draft>): void {
    this.store.save({ ...this.draft(), ...next });
  }

  private sheet(): Sheet {
    const { id, plan } = this.draft();
    return { id, plan };
  }

  /** One step someone can undo; false when there was no room for it. */
  private step(plan: ArenaPlan | null, picked?: Picked, id?: string | null) {
    if (!plan) return false;
    this.past.update((all) => [...all, this.sheet()].slice(-UNDO_STEPS));
    this.future.set([]);
    this.keep({ plan, ...(id === undefined ? {} : { id }) });
    if (picked !== undefined) this.choice.set(picked);
    return true;
  }

  private goTo(sheet: Sheet): void {
    // A new name isn't a step: it stays, unless another drawing comes back.
    const same = sheet.id === this.draft().id;
    this.keep({
      id: sheet.id,
      plan: same ? { ...sheet.plan, name: this.plan().name } : sheet.plan,
    });
  }

  undo(): void {
    const all = this.past();
    const last = all.at(-1);
    if (!last) return;
    this.future.update((f) => [...f, this.sheet()]);
    this.past.set(all.slice(0, -1));
    this.goTo(last);
  }

  redo(): void {
    const all = this.future();
    const next = all.at(-1);
    if (!next) return;
    this.past.update((p) => [...p, this.sheet()]);
    this.future.set(all.slice(0, -1));
    this.goTo(next);
  }

  pick(what: Picked): void {
    this.choice.set(what);
  }

  /** A number being typed passes through others: only a sound one counts. */
  setPlayers(players: number): void {
    if (Number.isInteger(players) && players >= 2 && players <= MOST_PLAYERS) {
      this.keep({ players });
    }
  }

  setFair(fair: boolean): void {
    this.keep({ fair });
  }

  rename(name: string): void {
    this.keep({ plan: { ...this.plan(), name } });
  }

  /** Typing "16" passes by "1": the walls must not be gone by the "6". */
  resize(size: MapSize): void {
    const widthM = Math.round(size.widthM);
    const lengthM = Math.round(size.lengthM);
    const { minSideM, maxSideM } = ARENA_LIMITS;
    const sound = [widthM, lengthM].every(
      (m) => m >= minSideM && m <= maxSideM,
    );
    const plan = this.plan();
    const same = widthM === plan.widthM && lengthM === plan.lengthM;
    if (!sound || same) return;
    this.step(resized(plan, { widthM, lengthM }), null);
    this.setPlayers(Math.min(this.players(), mostPlayers(this.plan())));
  }

  setHeight(wallM: number): void {
    this.step({ ...this.plan(), wallM });
  }

  setRoof(roof: Roof): void {
    this.step({ ...this.plan(), roof });
  }

  add(piece: Piece): boolean {
    return this.step(addPiece(this.plan(), piece, this.fair()), piece);
  }

  /** Puts one as near the middle as there is room. */
  addSomewhere(kind: Piece['kind'], turn: Piece['turn']): boolean {
    const plan = freePlace(this.plan(), kind, turn, this.fair());
    // The new one, or the first of a new pair.
    const added = plan?.pieces[this.plan().pieces.length] ?? null;
    return this.step(plan, added);
  }

  /** The plan with the picked thing somewhere else, or null. */
  private movedTo(at: Point): { plan: ArenaPlan; picked: Picked } | null {
    const picked = this.picked();
    if (!picked) return null;
    if (typeof picked === 'string') {
      const plan = moveBase(this.plan(), picked, at, this.fair());
      return plan && { plan, picked };
    }
    const next = { ...picked, x: at.x, y: at.y };
    const plan = replacePiece(
      this.plan(),
      indexOf(this.plan(), picked),
      next,
      this.fair(),
    );
    return plan && { plan, picked: next };
  }

  fits(at: Point): boolean {
    return this.movedTo(at) !== null;
  }

  moveTo(at: Point): boolean {
    const moved = this.movedTo(at);
    return moved ? this.step(moved.plan, moved.picked) : false;
  }

  /** One step with an arrow. */
  nudge(step: Point): boolean {
    const picked = this.picked();
    if (!picked) return false;
    if (typeof picked === 'string') {
      const base = this.plan()[picked];
      return this.moveTo({ x: base.x + step.x, y: base.y + step.y });
    }
    const index = indexOf(this.plan(), picked);
    const next = stepPiece(this.plan(), index, step, this.fair());
    return next ? this.step(next.plan, next.piece) : false;
  }

  turn(): boolean {
    const next = this.withPicked((plan, i) =>
      quarterTurn(plan, i, this.fair()),
    );
    return next ? this.step(next.plan, next.piece) : false;
  }

  copy(): boolean {
    const next = this.withPicked((plan, i) => copyPiece(plan, i, this.fair()));
    return next ? this.step(next.plan, next.piece) : false;
  }

  remove(): boolean {
    const plan = this.withPicked((p, i) => removePiece(p, i, this.fair()));
    return this.step(plan, null);
  }

  private withPicked<T>(change: (plan: ArenaPlan, index: number) => T) {
    const picked = this.picked();
    return picked && typeof picked !== 'string'
      ? change(this.plan(), indexOf(this.plan(), picked))
      : null;
  }

  /** Opens a way out where someone pressed, or closes the one there. */
  door(p: Point): boolean {
    return this.toggle(doorFor(this.plan(), p));
  }

  toggle(door: Door): boolean {
    return this.step(toggleDoor(this.plan(), door, this.fair()));
  }

  /** Blue's side made like red's. */
  even(): boolean {
    const done = this.step(evened(this.plan()), null);
    if (done) this.setFair(true);
    return done;
  }

  clear(): void {
    this.step({ ...this.plan(), pieces: [] }, null);
  }

  /** Walls and cover for so many players, around the bases and the exits. */
  fill(seed: number): void {
    const empty = { ...this.plan(), pieces: [] };
    if (this.step(fillArena(empty, this.players(), seed), null)) {
      this.setFair(true);
    }
  }

  open(plan: ArenaPlan, id: string | null, players?: number): void {
    this.step(plan, null, id);
    this.keep({
      fair: isFair(plan),
      players: players ?? Math.min(this.players(), mostPlayers(plan)),
    });
  }

  private async run<T>(
    action: (api: Awaited<ReturnType<BarqSession['api']>>) => Promise<T>,
  ): Promise<T | null> {
    this.busy.set(true);
    this.problem.set(null);
    try {
      return await action(await this.session.api());
    } catch (error) {
      this.problem.set(problemOf(error));
      return null;
    } finally {
      this.busy.set(false);
    }
  }

  /** The venue's drawings, for its team; nobody else has any here. */
  async load(): Promise<void> {
    if (!this.team()) {
      this.saved.set(null);
      return;
    }
    try {
      const api = await this.session.api();
      this.saved.set((await api.arenas(this.slug)).arenas);
    } catch (error) {
      this.problem.set(problemOf(error));
    }
  }

  /** Saves the drawing over its original, or as a new one. */
  async save(asNew = false): Promise<boolean> {
    const id = asNew ? null : (this.original()?.id ?? null);
    const done = await this.run((api) =>
      api.saveArena(this.slug, this.plan(), id),
    );
    if (!done) return false;
    this.saved.set(done.arenas);
    this.keep({ id: done.saved });
    return true;
  }

  async delete(id: string): Promise<boolean> {
    const left = await this.run((api) => api.deleteArena(this.slug, id));
    if (!left) return false;
    this.saved.set(left.arenas);
    return true;
  }
}
