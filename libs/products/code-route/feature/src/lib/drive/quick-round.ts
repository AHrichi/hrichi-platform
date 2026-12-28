import { computed, signal, type WritableSignal } from '@angular/core';
import {
  answerDrill,
  type Choice,
  type Drill,
  DRILL_KINDS,
  DRILL_SKILL,
  type DrillAnswer,
  type DrillKind,
  DrillPlay,
  drillSuits,
  type DriveFrame,
  makeDrill,
  type Mark,
  type Random,
  shuffled,
  type Vehicle,
} from '@ah/products/code-route/domain';

export const ROUND = 10;

export interface Answered {
  readonly drill: Drill;
  readonly answer: DrillAnswer;
}

/** The kinds a round goes through: each once before any comes twice. */
export function roundOf(
  kinds: readonly DrillKind[],
  vehicle: Vehicle,
  random: Random,
  count = ROUND,
): readonly DrillKind[] {
  const fit = (kinds.length ? kinds : DRILL_KINDS).filter((kind) =>
    drillSuits(kind, vehicle),
  );
  // Gears in an automatic: nothing fits, so train something that does.
  const pool = fit.length
    ? fit
    : DRILL_KINDS.filter((kind) => drillSuits(kind, vehicle));
  const round: DrillKind[] = [];
  while (round.length < count) round.push(...shuffled(random, pool));
  return round.slice(0, count);
}

/** Half the width the map needs to show what a drill asks about. */
export function reachOf({ world, movers }: Drill): number {
  const { s } = world.start;
  const ahead = [
    ...world.lights.map((light) => light.s),
    ...world.junctions.map((junction) => junction.s),
    ...world.gates.map((gate) => gate.to),
    ...movers.map((mover) => mover.s),
  ].map((at) => (at - s + 6) / 1.25);
  const beside = movers.map((mover) => (Math.abs(mover.d) + 3) / 0.8);
  return Math.max(0, ...ahead, ...beside);
}

/** Ten moments of driving, each with a few seconds and one choice. */
export class QuickRound {
  readonly index = signal(0);
  readonly answered = signal<readonly Answered[]>([]);
  readonly drill: WritableSignal<Drill>;
  readonly answer = signal<DrillAnswer | null>(null);
  readonly hud = signal<DriveFrame | null>(null);
  /** The share of the time left, from 1 to 0. */
  readonly left = signal(1);
  readonly over = signal(false);
  readonly last = computed(() => this.index() === this.kinds.length - 1);
  readonly right = computed(
    () => this.answered().filter(({ answer }) => answer.right).length,
  );

  private play: DrillPlay;
  private sinceHud = 0;

  constructor(
    readonly kinds: readonly DrillKind[],
    private readonly vehicle: Vehicle,
    private readonly random: Random,
    private readonly marked: (mark: Mark) => void,
  ) {
    this.drill = signal(this.make(0));
    this.play = new DrillPlay(this.drill());
    this.hud.set(this.play.frame());
  }

  private make(index: number): Drill {
    return makeDrill(this.kinds[index], this.vehicle, this.random);
  }

  frame(): DriveFrame {
    return this.play.frame();
  }

  advance(seconds: number, smooth = false): void {
    if (this.answer() || this.over()) return;
    this.play.step(seconds);
    this.sinceHud += seconds;
    const { limit } = this.drill();
    if (smooth || this.sinceHud > 1 / 12) {
      this.sinceHud = 0;
      this.hud.set(this.play.frame());
      this.left.set(1 - this.play.time / limit);
    }
    if (this.play.time >= limit) this.choose(null);
  }

  choose(choice: Choice | null): void {
    if (this.answer() || this.over()) return;
    const drill = this.drill();
    const answer = answerDrill(drill, choice, this.play.time);
    this.hud.set(this.play.frame());
    this.answer.set(answer);
    this.answered.update((all) => [...all, { drill, answer }]);
    this.marked({
      skill: DRILL_SKILL[drill.kind],
      right: answer.right,
      ...(choice === null ? {} : { ms: answer.ms }),
    });
  }

  next(): void {
    if (this.last()) {
      this.over.set(true);
      return;
    }
    this.index.update((i) => i + 1);
    this.drill.set(this.make(this.index()));
    this.play = new DrillPlay(this.drill());
    this.answer.set(null);
    this.left.set(1);
    this.hud.set(this.play.frame());
  }

  /** The middle one of the answering times, in milliseconds. */
  readonly middle = computed(() => {
    const times = this.answered()
      .map(({ answer }) => answer.ms)
      .sort((a, b) => a - b);
    return times[Math.floor(times.length / 2)] ?? 0;
  });
}
