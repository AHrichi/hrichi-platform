import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  type Gear,
  FIRST_VENUE_BOOKING,
  localDay,
  mapSize,
  themeOn,
  type ArenaMap as ArenaMapData,
  MODES,
  type ModeId,
  PLAYABLE_WEAPONS,
  type SessionView,
  type WeaponId,
} from '@ah/products/lasertag/domain';
import { AhAlert, AhButton, AhSegmentedControl, AhStepper } from '@ah/ui';
import { BarqI18n } from '../../i18n/barq-i18n';
import { BarqSession } from '../../state/barq-session';
import { MatchRunner } from '../../state/match-runner';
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

  readonly session = input.required<SessionView>();
  readonly gear = input.required<readonly Gear[]>();
  readonly map = input.required<ArenaMapData>();

  /** A theme's featured mode first (infection night at Halloween). */
  protected readonly mode = signal<ModeId>(
    themeOn(localDay(new Date(), FIRST_VENUE_BOOKING))?.modes[0] ??
      'team-deathmatch',
  );
  protected readonly minutes = signal(5);
  protected readonly bots = signal(6);
  protected readonly weapon = signal<WeaponId>('rifle');
  protected readonly balanced = signal(true);
  protected readonly starting = signal(false);

  protected readonly modes = computed(() =>
    MODES.map((m) => ({ value: m, label: this.i18n.t().modes[m] })),
  );
  protected readonly weapons = computed(() =>
    PLAYABLE_WEAPONS.map((w) => ({
      value: w,
      label: this.i18n.t().weapons[w],
    })),
  );
  protected readonly size = computed(() => mapSize(this.map()));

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
    this.runner.start(
      this.session().session.id,
      this.session().roster,
      this.gear(),
      {
        mode: this.mode(),
        minutes: this.minutes(),
        bots: this.bots(),
        weapon: this.weapon(),
        ...(skills ? { skills } : {}),
      },
      this.size(),
    );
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
