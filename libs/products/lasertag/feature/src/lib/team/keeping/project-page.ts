import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { AhAlert, AhProgressBar } from '@ah/ui';
import { BarqI18n } from '../../i18n/barq-i18n';
import { VenueDesk } from '../../state/venue-desk';
import { PROJECT } from '../i18n/project.en';
import { TeamI18n } from '../team-i18n';
import { WayDesk } from '../way/way-desk';
import { WayWords } from '../way/way-words';
import { NotesCard } from './notes-card';

/**
 * The report on our approach (ADR-0074): what the project is, how we go
 * about it and why, what nobody has tried, and what can stop it. Money and
 * agreements are in the managers' notes, never in these words.
 */
@Component({
  selector: 'lt-project-page',
  imports: [AhAlert, AhProgressBar, NotesCard, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './project-page.html',
  styleUrls: [
    '../../screens/screen.scss',
    '../pages/pages.scss',
    './keeping.scss',
    './project-page.scss',
  ],
  // English inside a page in another language, until someone translates it.
  host: { '[attr.lang]': 'voice.lang()', '[attr.dir]': 'voice.dir()' },
})
export class ProjectPage {
  protected readonly i18n = inject(BarqI18n);
  protected readonly team = inject(TeamI18n);
  protected readonly desk = inject(VenueDesk);
  protected readonly way = inject(WayDesk);
  private readonly steps = inject(WayWords);

  protected readonly words = this.team.pick(PROJECT);
  protected readonly voice = this.team.voice(PROJECT);

  protected readonly stage = computed(() => {
    const now = this.way.now();
    const phases = this.way.phases() ?? [];
    if (!now) return null;
    const t = this.team.t().way;
    const n = (value: number) => this.i18n.num(value);
    return {
      number: t.stage(
        n(phases.findIndex((p) => p.id === now.id) + 1),
        n(phases.length),
      ),
      title: t.phases[now.id].title,
      goal: t.phases[now.id].goal,
    };
  });
  protected readonly next = computed(() => {
    const next = this.way.next();
    return next && this.steps.of(next.id).label;
  });
  protected readonly risks = computed(() => {
    const checks = this.desk.venue()?.checks ?? {};
    return this.words().risks.list.map((risk) => ({
      ...risk,
      settled: Boolean(checks[risk.check]),
    }));
  });
  protected readonly story = computed(() =>
    this.words().story.list.map(([day, what]) => ({
      day: this.i18n.day(day),
      what,
    })),
  );

  constructor() {
    void this.way.load();
  }
}
