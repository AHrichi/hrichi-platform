import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  type ElementRef,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  ARENA_LIMITS,
  type Piece,
  type Point,
  type Roof,
  ROOFS,
} from '@ah/products/lasertag/domain';
import {
  checkArena,
  isFair,
  mostPlayers,
  samePlan,
} from '@ah/products/lasertag/domain/arena';
import { SceneHost } from '@ah/three/angular';
import {
  AhAlert,
  AhButton,
  AhFoldSection,
  AhSegmentedControl,
  AhStepper,
  AhSwitch,
} from '@ah/ui';
import { BarqI18n } from '../../i18n/barq-i18n';
import { VenueDesk } from '../../state/venue-desk';
import { TeamI18n } from '../team-i18n';
import { ArenaWords } from './arena-words';
import type { ArenaSceneParams } from '../three/arena-scene';
import { ArenaCanvas, type ArenaTool } from './arena-canvas';
import { ArenaDesk, MOST_PLAYERS, type Picked } from './arena-desk';
import { checkLines } from './check-lines';

const TOOLS: readonly ArenaTool[] = [
  'move',
  'wall',
  'tower',
  'low',
  'door',
  'erase',
];
const HEIGHTS = ['1.8', '2', '2.2', '2.5', '3'];
const ZOOMS = [1, 1.5, 2, 3];
const ARROWS: Readonly<Record<string, Point>> = {
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
};
/** The four buttons, in the order they read. */
const PAD = [
  { id: 'left', key: 'ArrowLeft', sign: '←' },
  { id: 'up', key: 'ArrowUp', sign: '↑' },
  { id: 'down', key: 'ArrowDown', sign: '↓' },
  { id: 'right', key: 'ArrowRight', sign: '→' },
] as const;

/**
 * Drawing the arena (ADR-0070): tools and the drawing side by side with the
 * checks, which follow every change. A finger, a mouse, the buttons and the
 * keyboard can all do everything.
 */
@Component({
  selector: 'lt-arena-plan-page',
  imports: [
    AhAlert,
    AhButton,
    AhFoldSection,
    AhSegmentedControl,
    AhStepper,
    AhSwitch,
    ArenaCanvas,
    RouterLink,
    SceneHost,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './plan-page.html',
  styleUrls: [
    '../../screens/screen.scss',
    '../pages/pages.scss',
    './plan-page.scss',
  ],
  host: { '(keydown)': 'shortcut($event)' },
})
export class ArenaPlanPage {
  protected readonly i18n = inject(BarqI18n);
  protected readonly team = inject(TeamI18n);
  protected readonly words = inject(ArenaWords);
  protected readonly desk = inject(ArenaDesk);
  protected readonly venue = inject(VenueDesk);
  private readonly board = viewChild<ElementRef<HTMLElement>>('board');

  protected readonly limits = ARENA_LIMITS;
  protected readonly mostPlayers = MOST_PLAYERS;
  protected readonly pad = PAD;
  protected readonly plan = this.desk.plan;

  protected readonly tool = signal<ArenaTool>('move');
  protected readonly tools = computed(() => {
    const t = this.words.t().plan.tool;
    return TOOLS.map((value) => ({ value, label: t[value] }));
  });
  protected readonly wallTurn = signal<Piece['turn']>('v');
  private readonly zoomAt = signal(0);
  protected readonly zoom = computed(() => ZOOMS[this.zoomAt()]);
  protected readonly widest = computed(
    () => this.zoomAt() === ZOOMS.length - 1,
  );
  /** Said on the drawing, until the next change. */
  protected readonly said = signal('');
  protected readonly marks = signal<readonly Point[]>([]);
  protected readonly three = signal(false);
  private readonly view = viewChild(SceneHost);
  protected readonly noThree = computed(
    () => this.view()?.unavailable() ?? false,
  );
  private readonly fills = signal(0);
  protected readonly filled = computed(() => this.fills() > 0);

  protected readonly loadScene = () => import('../three/arena-scene');
  protected readonly scene = computed<ArenaSceneParams>(() => ({
    plan: this.plan(),
  }));

  protected readonly counts = computed(() => {
    const plan = this.plan();
    const count = (kind: Piece['kind']) =>
      this.i18n.num(plan.pieces.filter((p) => p.kind === kind).length);
    return this.words
      .t()
      .plan.summary(
        count('wall'),
        count('tower'),
        count('low'),
        this.i18n.num(plan.doors.length),
      );
  });
  protected readonly pictured = computed(() => {
    const { name, widthM, lengthM } = this.plan();
    const num = (n: number) => this.i18n.num(n);
    const t = this.words.t();
    return `${t.picture(name, num(widthM), num(lengthM))} ${this.counts()}`;
  });

  protected readonly checks = computed(() =>
    checkLines(
      checkArena(this.plan(), this.desk.players()),
      this.words.t().checks,
      this.i18n,
    ),
  );
  protected readonly toFix = computed(() =>
    this.checks()
      .filter((c) => c.level !== 'good')
      .sort((a, b) => Number(b.level === 'stop') - Number(a.level === 'stop')),
  );
  protected readonly uneven = computed(() => !isFair(this.plan()));
  protected readonly most = computed(() => mostPlayers(this.plan()));

  protected readonly things = computed(() =>
    this.plan().pieces.map((piece) => ({
      piece,
      key: `${piece.kind}${piece.x}-${piece.y}${piece.turn}`,
      label: this.nameOf(piece),
    })),
  );
  protected readonly pickedName = computed(() => {
    const picked = this.desk.picked();
    return picked ? this.nameOf(picked) : null;
  });
  protected readonly pickedPiece = computed(() => {
    const picked = this.desk.picked();
    return picked && typeof picked !== 'string' ? picked : null;
  });

  protected readonly heights = HEIGHTS.map((value) => ({
    value,
    label: `${value} m`,
  }));
  protected readonly roofs = computed(() => {
    const t = this.words.t().plan.roofs;
    return ROOFS.map((value) => ({ value, label: t[value] }));
  });
  protected readonly sizeSum = computed(() => {
    const t = this.words.t();
    const { widthM, lengthM, wallM, roof } = this.plan();
    const num = (n: number) => this.i18n.num(n);
    return t.plan.sizeSum(
      t.size(num(widthM), num(lengthM)),
      num(wallM),
      t.plan.roofs[roof].toLowerCase(),
    );
  });

  protected readonly named = computed(() => this.plan().name.trim() !== '');
  protected readonly map = computed(() => this.venue.venue()?.maps[0] ?? null);
  protected readonly inUse = computed(() => {
    const used = this.map()?.plan;
    return !!used && samePlan(used, this.plan());
  });
  protected readonly usingFailed = signal(false);

  constructor() {
    // Whoever signs in while the page is open sees the venue's drawings.
    effect(() => {
      this.desk.team();
      untracked(() => void this.desk.load());
    });
  }

  private nameOf(thing: NonNullable<Picked>): string {
    const t = this.words.t().plan;
    if (typeof thing === 'string') {
      const { x, y } = this.plan()[thing];
      return t.at(t.things[thing], this.i18n.num(x), this.i18n.num(y));
    }
    const name =
      thing.kind === 'wall'
        ? `${t.things.wall} (${t.turned[thing.turn]})`
        : t.things[thing.kind];
    return t.at(name, this.i18n.num(thing.x), this.i18n.num(thing.y));
  }

  /** After a change: what was said and shown is about the old drawing. */
  protected changed(): void {
    this.said.set('');
    this.marks.set([]);
  }

  protected answer(done: boolean): void {
    this.changed();
    if (!done) this.said.set(this.words.t().plan.noRoom);
  }

  protected addOne(): void {
    const tool = this.tool();
    if (tool === 'wall' || tool === 'tower' || tool === 'low') {
      this.answer(this.desk.addSomewhere(tool, this.wallTurn()));
    }
  }

  protected turn(): void {
    const done = this.desk.turn();
    const piece = this.pickedPiece();
    // The next wall runs like this one.
    if (done && piece) this.wallTurn.set(piece.turn);
    this.answer(done);
  }

  protected nudge(key: string): void {
    this.answer(this.desk.nudge(ARROWS[key]));
  }

  protected pick(piece: Piece): void {
    this.desk.pick(piece);
    this.changed();
  }

  protected undo(): void {
    this.desk.undo();
    this.changed();
  }

  protected redo(): void {
    this.desk.redo();
    this.changed();
  }

  protected zoomBy(step: 1 | -1): void {
    this.zoomAt.update((z) =>
      Math.max(0, Math.min(ZOOMS.length - 1, z + step)),
    );
  }

  protected resize(size: { widthM?: number; lengthM?: number }): void {
    const { widthM, lengthM } = this.plan();
    this.desk.resize({ widthM, lengthM, ...size });
    this.changed();
  }

  protected setHeight(height: string): void {
    this.desk.setHeight(Number(height));
  }

  protected setRoof(roof: Roof): void {
    this.desk.setRoof(roof);
  }

  protected fill(): void {
    this.fills.update((n) => n + 1);
    this.desk.fill(this.fills());
    this.changed();
  }

  protected clear(): void {
    this.desk.clear();
    this.changed();
  }

  protected even(): void {
    this.answer(this.desk.even());
  }

  protected show(at: readonly Point[]): void {
    this.three.set(false);
    // A new list each time, so the rings run again.
    this.marks.set([...at]);
    this.board()?.nativeElement.scrollIntoView?.({
      block: 'nearest',
      behavior: 'smooth',
    });
  }

  /** Undo and redo anywhere; arrows and Delete on the drawing or its list. */
  protected shortcut(event: KeyboardEvent): void {
    const target = event.target as HTMLElement;
    if (target.closest('input, textarea, select, [role="radiogroup"]')) return;
    const key = event.key.toLowerCase();
    if (event.ctrlKey || event.metaKey) {
      if (key === 'z' || key === 'y') {
        event.preventDefault();
        if (key === 'y' || event.shiftKey) this.redo();
        else this.undo();
      }
      return;
    }
    if (!this.desk.picked() || !target.closest('.moves')) return;
    if (ARROWS[event.key]) {
      event.preventDefault();
      this.nudge(event.key);
    } else if (event.key === 'Delete' || event.key === 'Backspace') {
      event.preventDefault();
      this.answer(this.desk.remove());
    }
  }

  protected async save(asNew = false): Promise<void> {
    this.changed();
    if (await this.desk.save(asNew)) {
      this.said.set(this.words.t().plan.savedNow);
    }
  }

  /** Sets the venue's map up like the drawing, or back to its measures. */
  protected async use(on: boolean): Promise<void> {
    const map = this.map();
    if (!map) return;
    this.usingFailed.set(false);
    const plan = on ? this.plan() : null;
    const done = await this.venue.manage((api, slug) =>
      api.useArena(slug, map.id, plan),
    );
    this.usingFailed.set(!done);
  }
}
