import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  linkedSignal,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import {
  FIRST_VENUE_BOOKING,
  localDay,
  localTime,
  momentOf,
} from '@ah/products/lasertag/domain';
import {
  drawGames,
  gamesIn,
  mayDraw,
  minutesFor,
  nextGame,
  type Tournament,
  TOURNAMENT_FORMATS,
  TOURNAMENT_LIMITS,
  type TournamentFormat,
  type TournamentView,
  withScore,
} from '@ah/products/lasertag/domain/tournament';
import {
  AhAlert,
  AhButton,
  AhModal,
  AhSegmentedControl,
  AhStepper,
} from '@ah/ui';
import { BarqI18n } from '../../i18n/barq-i18n';
import { BarqSession, type Problem, problemOf } from '../../state/barq-session';
import {
  seatName,
  stageName,
  TournamentBoard,
} from '../../ui/tournament-board';
import { kept } from '../kept';
import { TeamI18n } from '../team-i18n';
import { EventDesk } from './event-desk';

type Score = readonly [number, number];

const MINUTES = {
  game: { min: 2, max: 30 },
  rest: { min: 0, max: 30 },
} as const;

const sound = (n: number, { min, max }: { min: number; max: number }) =>
  Number.isInteger(n) && n >= min && n <= max;

/**
 * The tournament of an event: type the teams, draw the games, then keep the
 * scores, one game after another. Anyone of the team can: the one with the
 * phone in hand isn't always the manager.
 */
@Component({
  selector: 'lt-tournament-page',
  imports: [
    AhAlert,
    AhButton,
    AhModal,
    AhSegmentedControl,
    AhStepper,
    TournamentBoard,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './tournament-page.html',
  styleUrls: [
    '../../screens/screen.scss',
    '../pages/pages.scss',
    './tournament-page.scss',
  ],
})
export class TournamentPage {
  protected readonly i18n = inject(BarqI18n);
  protected readonly team = inject(TeamI18n);
  protected readonly desk = inject(EventDesk);
  private readonly session = inject(BarqSession);

  /** The page is made again for another event. */
  private readonly id =
    inject(ActivatedRoute).snapshot.paramMap.get('id') ?? '';
  protected readonly event = computed(
    () => this.desk.view()?.events.find((e) => e.id === this.id) ?? null,
  );
  protected readonly view = signal<TournamentView | null>(null);
  protected readonly busy = signal(false);
  protected readonly problem = signal<Problem | null>(null);
  protected readonly said = signal('');

  // Before the draw
  /** Typed names stay on this device: twelve teams are long to type. */
  private readonly names = kept<readonly string[]>(`teams.${this.id}`, (s) =>
    Array.isArray(s)
      ? s
          .filter((n): n is string => typeof n === 'string')
          .slice(0, TOURNAMENT_LIMITS.maxTeams)
      : [],
  );
  protected readonly teams = this.names.value.asReadonly();
  protected readonly typed = signal('');
  /** Why a name wasn't taken. */
  protected readonly refused = signal<'full' | 'twice' | null>(null);
  protected readonly nameLength = TOURNAMENT_LIMITS.name;
  private readonly many = computed(
    () => this.teams().length >= TOURNAMENT_LIMITS.groupsFrom,
  );
  /** Groups suit six teams or more; a league, fewer. */
  protected readonly format = linkedSignal<TournamentFormat>(() =>
    this.many() ? 'groups' : 'league',
  );
  protected readonly formats = computed(() => {
    const names = this.team.t().events.tournament.formats;
    return TOURNAMENT_FORMATS.map((value) => ({ value, label: names[value] }));
  });
  protected readonly minutes = MINUTES;
  protected readonly gameMin = signal(8);
  protected readonly restMin = signal(4);
  private readonly eventStart = computed(() => this.event()?.start ?? '');
  protected readonly time = linkedSignal(() =>
    this.eventStart()
      ? localTime(new Date(this.eventStart()), FIRST_VENUE_BOOKING)
      : '',
  );
  private readonly firstGame = computed(() =>
    this.eventStart()
      ? momentOf(
          localDay(new Date(this.eventStart()), FIRST_VENUE_BOOKING),
          this.time(),
          FIRST_VENUE_BOOKING,
        )
      : null,
  );
  /** What the draw would give; null while something is missing. */
  protected readonly plan = computed(() => {
    const [teams, start] = [this.teams().length, this.firstGame()];
    const event = this.event();
    if (
      !event ||
      !start ||
      teams < TOURNAMENT_LIMITS.minTeams ||
      (this.format() === 'groups' && !this.many()) ||
      !sound(this.gameMin(), MINUTES.game) ||
      !sound(this.restMin(), MINUTES.rest)
    ) {
      return null;
    }
    const games = gamesIn(this.format(), teams);
    const minutes = minutesFor(games, this.gameMin(), this.restMin());
    const end = new Date(Date.parse(start) + minutes * 60_000).toISOString();
    return {
      start,
      text: this.team
        .t()
        .events.tournament.plan(this.i18n.num(games), this.i18n.venueTime(end)),
      late: end > event.end,
    };
  });

  // After the draw
  protected readonly picked = signal<string | null>(null);
  protected readonly again = signal(false);
  /** The game to write: the one pressed, or else the next one. */
  private readonly game = computed(() => {
    const t = this.view()?.tournament;
    if (!t) return null;
    return t.games.find((g) => g.id === this.picked()) ?? nextGame(t);
  });
  /** A newer version of the same game keeps what was just typed. */
  private readonly gameKey = computed(() => {
    const game = this.game();
    return JSON.stringify([game?.id, game?.score ?? null]);
  });
  protected readonly score = linkedSignal<string, Score>({
    source: this.gameKey,
    computation: () => untracked(this.game)?.score ?? [0, 0],
  });
  protected readonly maxScore = TOURNAMENT_LIMITS.score;
  protected readonly writing = computed(() => {
    const [t, game] = [this.view()?.tournament, this.game()];
    if (!t || !game) return null;
    const words = this.team.t().events.tournament;
    const colours = this.i18n.t().teams;
    const board = this.i18n.t().evening.tournament;
    const [a, b] = this.score();
    const number = this.i18n.num(t.games.indexOf(game) + 1);
    const whole = { min: 0, max: TOURNAMENT_LIMITS.score };
    return {
      title: words.scoreOf(
        number,
        stageName(board, game) || board.stages[game.stage],
      ),
      a: words.wears(seatName(board, t, game.a), colours.red),
      b: words.wears(seatName(board, t, game.b), colours.blue),
      written: game.score !== null,
      /** A cup game can't end level. */
      level: !mayDraw(game.stage) && a === b,
      sound: sound(a, whole) && sound(b, whole),
    };
  });

  private readonly writer = viewChild<ElementRef<HTMLElement>>('writer');

  constructor() {
    if (!this.desk.view()) void this.desk.load();
    void this.load();
  }

  private async load(): Promise<void> {
    try {
      const api = await this.session.api();
      this.view.set(await api.tournament(this.id));
    } catch (error) {
      this.problem.set(problemOf(error));
    }
  }

  private async save(tournament: Tournament | null): Promise<boolean> {
    const rev = this.view()?.rev;
    if (rev === undefined) return false;
    this.busy.set(true);
    this.problem.set(null);
    this.said.set('');
    try {
      const api = await this.session.api();
      this.view.set(await api.saveTournament(this.id, rev, tournament));
      return true;
    } catch (error) {
      const problem = problemOf(error);
      this.problem.set(problem);
      // Another phone wrote first: show what it wrote.
      if (problem.detail === 'stale') await this.load();
      return false;
    } finally {
      this.busy.set(false);
    }
  }

  /** One name, or a list pasted from a message. */
  protected add(): void {
    const names = this.typed()
      .split(/[\n,;]/)
      .map((n) => n.trim().slice(0, TOURNAMENT_LIMITS.name))
      .filter(Boolean);
    const teams = [...this.teams()];
    this.refused.set(null);
    for (const name of names) {
      const same = (n: string) =>
        n.toLocaleLowerCase() === name.toLocaleLowerCase();
      if (teams.some(same)) this.refused.set('twice');
      else if (teams.length >= TOURNAMENT_LIMITS.maxTeams) {
        this.refused.set('full');
      } else teams.push(name);
    }
    this.names.save(teams);
    this.typed.set('');
  }

  protected onEnter(event: Event): void {
    event.preventDefault();
    this.add();
  }

  /** A pasted list has several lines: a text field would join them. */
  protected onPaste(event: ClipboardEvent): void {
    const text = event.clipboardData?.getData('text') ?? '';
    if (!/[\n,;]/.test(text.trim())) return;
    event.preventDefault();
    this.typed.set(text);
    this.add();
  }

  protected remove(name: string): void {
    this.refused.set(null);
    this.names.save(this.teams().filter((n) => n !== name));
  }

  protected async draw(): Promise<void> {
    const plan = this.plan();
    if (!plan) return;
    const teams = [...this.teams()];
    const [seed] = globalThis.crypto.getRandomValues(new Uint32Array(1));
    await this.save({
      v: 1,
      format: this.format(),
      teams,
      start: plan.start,
      gameMin: this.gameMin(),
      breakMin: this.restMin(),
      games: drawGames(this.format(), teams.length, seed),
    });
  }

  /** Back to the teams, to draw once more. */
  protected async startAgain(): Promise<void> {
    const t = this.view()?.tournament;
    this.again.set(false);
    if (!t) return;
    this.names.save(t.teams);
    if (await this.save(null)) this.picked.set(null);
  }

  protected write(id: string): void {
    this.said.set('');
    this.picked.set(id);
    this.writer()?.nativeElement.scrollIntoView?.({ block: 'center' });
    this.writer()?.nativeElement.focus({ preventScroll: true });
  }

  protected type(side: 0 | 1, value: number): void {
    const [a, b] = this.score();
    this.score.set(side === 0 ? [value, b] : [a, value]);
  }

  protected async keep(score: Score | null): Promise<void> {
    const [t, game] = [this.view()?.tournament, this.game()];
    if (!t || !game) return;
    if (await this.save(withScore(t, game.id, score))) {
      this.picked.set(null);
      this.said.set(this.team.t().events.saved);
    }
  }
}
