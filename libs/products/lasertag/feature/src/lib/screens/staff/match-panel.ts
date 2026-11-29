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
  mapSize,
  type ArenaMap as ArenaMapData,
  MODES,
  type ModeId,
  PLAYABLE_WEAPONS,
  type SessionView,
  type WeaponId,
} from '@ah/products/lasertag/domain';
import { AhAlert, AhButton, AhSegmentedControl, AhStepper } from '@ah/ui';
import { BarqI18n } from '../../i18n/barq-i18n';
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
  protected readonly runner = inject(MatchRunner);

  readonly session = input.required<SessionView>();
  readonly gear = input.required<readonly Gear[]>();
  readonly map = input.required<ArenaMapData>();

  protected readonly mode = signal<ModeId>('team-deathmatch');
  protected readonly minutes = signal(5);
  protected readonly bots = signal(6);
  protected readonly weapon = signal<WeaponId>('rifle');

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

  protected run(): void {
    if (this.session().roster.length === 0) return;
    this.runner.start(
      this.session().session.id,
      this.session().roster,
      this.gear(),
      {
        mode: this.mode(),
        minutes: this.minutes(),
        bots: this.bots(),
        weapon: this.weapon(),
      },
      this.size(),
    );
  }
}
