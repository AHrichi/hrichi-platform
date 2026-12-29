import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  signal,
  untracked,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  type Gear,
  arenaOf,
  type ArenaMap as ArenaMapData,
  featuredModes,
  type ModeId,
  modesFor,
  PLAYABLE_WEAPONS,
  type SessionView,
  type WeaponId,
} from '@ah/products/lasertag/domain';
import { AhAlert, AhButton, AhSegmentedControl, AhStepper } from '@ah/ui';
import { BarqI18n } from '../../i18n/barq-i18n';
import { BarqSession } from '../../state/barq-session';
import { VenueToday } from '../../state/venue-today';
import { GearLink } from '../../state/gear-link';
import {
  kitNumber,
  MatchRunner,
  type MatchSource,
} from '../../state/match-runner';
import { TeamI18n } from '../../team/team-i18n';
import { ArenaMap } from '../../ui/arena-map';

/** The counter's match: settings, the live game, then where it was saved. */
@Component({
  selector: 'lt-match-panel',
  imports: [
    AhAlert,
    AhButton,
    AhSegmentedControl,
    AhStepper,
    ArenaMap,
    RouterLink,
  ],
  providers: [MatchRunner],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './match-panel.html',
  styleUrls: ['../screen.scss', './match-panel.scss'],
})
export class MatchPanel {
  protected readonly i18n = inject(BarqI18n);
  private readonly barq = inject(BarqSession);
  protected readonly runner = inject(MatchRunner);
  protected readonly team = inject(TeamI18n);
  protected readonly link = inject(GearLink);

  readonly session = input.required<SessionView>();
  readonly gear = input.required<readonly Gear[]>();
  readonly map = input.required<ArenaMapData>();

  private readonly venue = inject(VenueToday);
  /** All the games and blasters, or the first two games with one (ADR-0073). */
  protected readonly allGames = computed(() => this.venue.opens('modes'));
  /** A theme's featured mode first (infection night at Halloween). */
  protected readonly mode = linkedSignal<boolean, ModeId>({
    source: this.allGames,
    computation: (open, before) =>
      before && modesFor(open).includes(before.value)
        ? before.value
        : featuredModes(untracked(this.venue.theme)?.modes ?? [], open)[0],
  });
  protected readonly minutes = signal(5);
  protected readonly bots = signal(6);
  protected readonly weapon = linkedSignal<boolean, WeaponId>({
    source: this.allGames,
    computation: (open, before) => (open && before?.value) || 'rifle',
  });
  protected readonly balanced = signal(true);
  protected readonly starting = signal(false);

  protected readonly source = signal<MatchSource>('simulator');
  protected readonly sources = computed(() => {
    const t = this.team.t().link;
    return [
      { value: 'simulator' as const, label: t.simulator },
      {
        value: 'gear' as const,
        label: this.link.pretend() ? t.pretend : t.gear,
      },
    ];
  });
  protected readonly sourceHint = computed(() => {
    const t = this.team.t().link;
    if (this.source() === 'simulator') return t.simulatorHint;
    return this.link.pretend() ? t.pretendHint : t.gearHint;
  });
  protected readonly byGear = computed(() => this.source() === 'gear');
  /** What stops a match with gear, in words, or null. */
  protected readonly gearProblem = computed(() => {
    if (!this.byGear()) return null;
    const t = this.team.t().link;
    if (this.link.state() !== 'on') return t.needGateway;
    return this.session().roster.length < 2 ? t.needTwo : null;
  });
  /** Checked-in kits nobody has heard: a warning, not a refusal. */
  protected readonly silent = computed(() => {
    if (!this.byGear() || this.link.state() !== 'on') return '';
    const heard = new Set(this.link.units().map((u) => u.unit));
    return this.session()
      .roster.filter((r) => !heard.has(kitNumber(r.vest) ?? 0))
      .map((r) => r.vest)
      .join(', ');
  });

  protected readonly modes = computed(() =>
    modesFor(this.allGames()).map((value) => ({
      value,
      label: this.i18n.t().modes[value],
    })),
  );
  protected readonly weapons = computed(() =>
    PLAYABLE_WEAPONS.map((w) => ({
      value: w,
      label: this.i18n.t().weapons[w],
    })),
  );
  protected readonly size = computed(() => arenaOf(this.map()));

  protected readonly clock = computed(() => {
    const total = Math.floor(this.runner.t() / 1000);
    return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
  });

  protected readonly scoreboard = computed(() => {
    const log = this.runner.log();
    const tags = this.runner.tags();
    const names = this.runner.names();
    return (log?.slots ?? [])
      .map((s, slot) => ({
        slot,
        name: names[slot],
        team: s.team,
        tags: tags[slot],
      }))
      .sort((a, b) => b.tags - a.tags || a.slot - b.slot)
      .slice(0, 8);
  });

  protected readonly result = computed(() => {
    const summary = this.runner.summary();
    if (!summary) return '';
    const results = this.i18n.t().results;
    const winner = summary.winner;
    if (winner.startsWith('slot:')) {
      return results.solo(
        this.i18n.ltr(this.runner.names()[Number(winner.slice(5))] ?? '?'),
      );
    }
    return (results as Record<string, string | ((n: string) => string)>)[
      winner
    ] as string;
  });

  protected async run(): Promise<void> {
    const roster = this.session().roster;
    if (roster.length === 0 || this.starting()) return;
    this.starting.set(true);
    const skills = await this.rosterSkills();
    this.starting.set(false);
    const settings = {
      mode: this.mode(),
      minutes: this.minutes(),
      bots: this.byGear() ? 0 : this.bots(),
      weapon: this.weapon(),
      ...(skills ? { skills } : {}),
    };
    const id = this.session().session.id;
    if (this.byGear()) {
      this.runner.startByGear(id, roster, this.gear(), settings, this.size());
    } else {
      this.runner.start(id, roster, this.gear(), settings, this.size());
    }
  }

  /** Skill in roster order, or null: an unbalanced game beats no game. */
  private async rosterSkills(): Promise<number[] | null> {
    if (this.mode() !== 'team-deathmatch' || !this.balanced()) return null;
    try {
      const api = await this.barq.api();
      const found = await api.rosterSkills(
        this.session().session.id,
        this.mode(),
      );
      const points = new Map(found.map((s) => [s.checkInId, s.points]));
      return this.session().roster.map((r) => points.get(r.checkInId) ?? 0);
    } catch {
      return null;
    }
  }
}
