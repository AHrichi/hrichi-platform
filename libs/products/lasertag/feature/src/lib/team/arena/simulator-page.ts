import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  type ElementRef,
  inject,
  linkedSignal,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  type ArenaPlan,
  MODES,
  type ModeId,
  PLAYABLE_WEAPONS,
  playMatch,
  type WeaponId,
} from '@ah/products/lasertag/domain';
import {
  COVER_OF,
  lightInside,
  playTrials,
  reachIn,
  READY_MADE_ARENAS,
  samePlan,
  type Sky,
  SKIES,
  type Squad,
  SQUAD_TACTICS,
  type SquadTactic,
  TRIAL_GAMES,
  TRIAL_MAPS,
  trialGame,
  type TrialMap,
  type TrialReport,
  type TrialSetup,
  verdictsOf,
} from '@ah/products/lasertag/domain/arena';
import {
  AhButton,
  AhProgressBar,
  AhSegmentedControl,
  AhSelect,
  AhStepper,
} from '@ah/ui';
import { BarqI18n } from '../../i18n/barq-i18n';
import { VenueDesk } from '../../state/venue-desk';
import { ArenaMap } from '../../ui/arena-map';
import { TeamI18n } from '../team-i18n';
import { ArenaWords } from './arena-words';
import { ArenaDesk } from './arena-desk';
import { LEVEL_SIGNS } from './check-lines';
import { Replay } from './replay';

/** Work this long, then let the page breathe. */
const SLICE_MS = 12;
/** Often enough to look like walking. */
const FRAME_MS = 50;
/** A hidden tab wakes up once a second: the game waits rather than jumps. */
const LONGEST_FRAME_MS = 250;
const SPEEDS = ['1', '4', '16'] as const;
type Speed = (typeof SPEEDS)[number];
const SIDES = ['red', 'blue'] as const;
type SideTeam = (typeof SIDES)[number];
type Style = Pick<Squad, 'weapon' | 'tactic'>;

interface Choice {
  readonly id: string;
  readonly name: string;
  readonly plan: ArenaPlan;
  readonly players: number;
}

/**
 * The game simulator (ADR-0070): choose an arena, two teams and the light,
 * then watch one game from above, or play twenty in a row to learn what the
 * arena does. It all runs in this page, a slice at a time, and nothing is
 * saved: it is a try, not a match.
 */
@Component({
  selector: 'lt-simulator-page',
  imports: [
    AhButton,
    AhProgressBar,
    AhSegmentedControl,
    AhSelect,
    AhStepper,
    ArenaMap,
    RouterLink,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './simulator-page.html',
  styleUrls: [
    '../../screens/screen.scss',
    '../pages/pages.scss',
    './plan-page.scss',
    './simulator-page.scss',
  ],
})
export class SimulatorPage {
  protected readonly i18n = inject(BarqI18n);
  protected readonly team = inject(TeamI18n);
  protected readonly words = inject(ArenaWords);
  protected readonly desk = inject(ArenaDesk);
  private readonly venue = inject(VenueDesk);
  private readonly stage = viewChild<ElementRef<HTMLElement>>('stage');

  protected readonly games = TRIAL_GAMES;
  protected readonly sides = SIDES;

  /** Your drawing, the one in use, the saved ones, then the ready-made. */
  private readonly choices = computed<readonly Choice[]>(() => {
    const t = this.words.t();
    const mine = this.desk.plan();
    const others = this.desk.saved() ?? [];
    const players = this.desk.players();
    const used = this.venue.venue()?.maps[0]?.plan;
    return [
      { id: 'mine', name: t.sim.mine(mine.name), plan: mine, players },
      ...(used && !samePlan(used, mine)
        ? [
            {
              id: 'used',
              name: `${used.name} (${t.inUse})`,
              plan: used,
              players,
            },
          ]
        : []),
      ...others
        .filter(
          (a) => !samePlan(a.plan, mine) && !(used && samePlan(a.plan, used)),
        )
        .map((a) => ({ id: a.id, name: a.plan.name, plan: a.plan, players })),
      ...READY_MADE_ARENAS.map((r) => ({
        id: `ready-${r.id}`,
        name: r.plan.name,
        plan: r.plan,
        players: r.players,
      })),
    ];
  });
  protected readonly arenas = computed(() =>
    this.choices().map((c) => ({ value: c.id, label: c.name })),
  );
  protected readonly arenaId = signal<string | null>('mine');
  private readonly arena = computed(
    () =>
      this.choices().find((c) => c.id === this.arenaId()) ?? this.choices()[0],
  );
  protected readonly map = computed(() => {
    const { plan } = this.arena();
    return {
      widthM: plan.widthM,
      lengthM: plan.lengthM,
      measured: true,
      plan,
    };
  });

  protected readonly mode = signal<ModeId>('team-deathmatch');
  protected readonly byTeams = computed(
    () => this.mode() === 'team-deathmatch',
  );
  protected readonly modes = computed(() =>
    MODES.map((value) => ({ value, label: this.i18n.t().modes[value] })),
  );
  protected readonly minutes = signal(5);
  protected readonly sky = signal<Sky>('night');
  protected readonly skies = computed(() => {
    const t = this.words.t().light.sky;
    return SKIES.map(({ id }) => ({ value: id, label: t[id] }));
  });
  protected readonly reach = computed(() => {
    const lux = SKIES.find((s) => s.id === this.sky())?.lux ?? 0;
    return reachIn(lightInside(lux, COVER_OF[this.arena().plan.roof]));
  });
  protected readonly lightHint = computed(() => {
    const t = this.words.t();
    const roof = t.plan.roofs[this.arena().plan.roof];
    const share = t.sim.lightHint(
      this.i18n.num(Math.round(this.reach() * 100)),
    );
    return `${roof}. ${share}`;
  });

  /** Half the arena's players on each side, until someone changes it. */
  protected readonly counts = linkedSignal<
    Choice,
    Readonly<Record<SideTeam, number>>
  >({
    source: this.arena,
    computation: ({ players }) => ({
      red: Math.ceil(players / 2),
      blue: Math.max(1, Math.floor(players / 2)),
    }),
  });
  protected readonly styles = signal<Readonly<Record<SideTeam, Style>>>({
    red: { weapon: 'rifle', tactic: 'mixed' },
    blue: { weapon: 'rifle', tactic: 'mixed' },
  });
  protected readonly weapons = computed(() =>
    PLAYABLE_WEAPONS.map((value) => ({
      value,
      label: this.i18n.t().weapons[value],
    })),
  );
  protected readonly tactics = computed(() => {
    const t = this.words.t().sim.tactics;
    return SQUAD_TACTICS.map((value) => ({
      value,
      label: t[value][0],
      hint: t[value][1],
    }));
  });

  private readonly setup = computed<TrialSetup>(() => ({
    plan: this.arena().plan,
    mode: this.mode(),
    red: { players: this.counts().red, ...this.styles().red },
    blue: { players: this.counts().blue, ...this.styles().blue },
    minutes: this.minutes(),
    reach: this.reach(),
  }));

  // Watching one game.
  protected readonly replay = signal<Replay | null>(null);
  protected readonly t = signal(0);
  protected readonly paused = signal(false);
  protected readonly speed = signal<Speed>('4');
  protected readonly speeds = computed(() => {
    const t = this.words.t().sim.speeds;
    return SPEEDS.map((value) => ({ value, label: t[value] }));
  });
  protected readonly dots = computed(() => this.replay()?.dots(this.t()) ?? []);
  protected readonly over = computed(() => {
    const replay = this.replay();
    return replay !== null && this.t() >= replay.endMs;
  });
  protected readonly clock = computed(() => {
    const s = Math.floor(this.t() / 1000);
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  });
  protected readonly score = computed(() => {
    const [red, blue] = SIDES.map((side) =>
      this.i18n.num(this.replay()?.tagsOf(side, this.t()) ?? 0),
    );
    return this.words.t().sim.tags(red, blue);
  });
  private seed = 0;
  private frame: ReturnType<typeof setInterval> | null = null;

  // Playing twenty.
  protected readonly progress = signal<number | null>(null);
  protected readonly percent = computed(() =>
    this.i18n.num(Math.round((this.progress() ?? 0) * 100)),
  );
  protected readonly report = signal<TrialReport | null>(null);
  protected readonly which = signal<TrialMap>('red');
  protected readonly maps = computed(() => {
    const t = this.words.t().sim.maps;
    return TRIAL_MAPS.map((value) => ({ value, label: t[value] }));
  });
  protected readonly verdicts = computed(() => {
    const report = this.report();
    if (!report) return [];
    const t = this.words.t();
    return verdictsOf(report).map(({ id, level }) => ({
      id,
      level,
      sign: LEVEL_SIGNS[level],
      levelName: t.checks.level[level],
      label: t.sim.verdict[id].label,
      text: t.sim.verdict[id][level],
    }));
  });
  /** The place that wins games, when there is one. */
  protected readonly ring = computed(() =>
    this.verdicts().some((v) => v.id === 'spot' && v.level !== 'good')
      ? (this.report()?.spot?.at ?? null)
      : null,
  );
  protected readonly pictured = computed(() => {
    const { name, widthM, lengthM } = this.arena().plan;
    return this.words
      .t()
      .picture(name, this.i18n.num(widthM), this.i18n.num(lengthM));
  });
  protected readonly round = Math.round;
  /** One more, and whatever is being worked out stops. */
  private work = 0;

  constructor() {
    effect(() => {
      this.desk.team();
      untracked(() => void this.desk.load());
    });
    // Another arena or other teams: what is on screen is about the old ones.
    effect(() => {
      this.setup();
      untracked(() => this.reset());
    });
    inject(DestroyRef).onDestroy(() => this.reset());
  }

  protected setCount(side: SideTeam, players: number): void {
    this.counts.update((c) => ({ ...c, [side]: players }));
  }

  protected setWeapon(side: SideTeam, weapon: WeaponId | null): void {
    if (weapon) this.setStyle(side, { weapon });
  }

  protected setTactic(side: SideTeam, tactic: SquadTactic | null): void {
    if (tactic) this.setStyle(side, { tactic });
  }

  private setStyle(side: SideTeam, change: Partial<Style>): void {
    this.styles.update((s) => ({ ...s, [side]: { ...s[side], ...change } }));
  }

  protected reset(): void {
    this.work += 1;
    this.stopClock();
    this.replay.set(null);
    this.progress.set(null);
    this.report.set(null);
  }

  /** Runs to the end, a slice at a time; null when something stopped it. */
  private async inSlices<T>(
    steps: Generator<number | void, T>,
  ): Promise<T | null> {
    const mine = ++this.work;
    for (;;) {
      const until = performance.now() + SLICE_MS;
      let step = steps.next();
      while (!step.done && performance.now() < until) step = steps.next();
      if (step.done) return step.value;
      if (typeof step.value === 'number') this.progress.set(step.value);
      await new Promise((resolve) => setTimeout(resolve));
      if (mine !== this.work) return null;
    }
  }

  private showStage(): void {
    this.stage()?.nativeElement.scrollIntoView?.({
      block: 'nearest',
      behavior: 'smooth',
    });
  }

  protected async watch(): Promise<void> {
    this.reset();
    this.showStage();
    const log = await this.inSlices(
      playMatch(trialGame(this.setup(), this.seed)),
    );
    if (!log) return;
    this.seed += 1;
    this.replay.set(new Replay(log));
    this.t.set(0);
    this.paused.set(false);
    let last = performance.now();
    this.frame = setInterval(() => {
      const now = performance.now();
      const passed = Math.min(LONGEST_FRAME_MS, now - last);
      last = now;
      if (this.paused()) return;
      const end = this.replay()?.endMs ?? 0;
      this.t.update((t) => Math.min(end, t + passed * Number(this.speed())));
      if (this.t() >= end) this.stopClock();
    }, FRAME_MS);
  }

  private stopClock(): void {
    if (this.frame) clearInterval(this.frame);
    this.frame = null;
  }

  protected async playMany(): Promise<void> {
    this.reset();
    this.progress.set(0);
    this.showStage();
    const report = await this.inSlices(
      playTrials(this.setup(), TRIAL_GAMES, this.seed),
    );
    if (!report) return;
    // Another twenty, not the same ones again.
    this.seed += TRIAL_GAMES;
    this.progress.set(null);
    this.report.set(report);
  }
}
