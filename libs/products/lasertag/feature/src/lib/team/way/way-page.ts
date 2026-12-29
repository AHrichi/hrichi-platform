import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  linkedSignal,
  signal,
  untracked,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  type Aspect,
  ASPECTS,
  type PhaseId,
  type WayId,
  type WayLine,
  type WayManual,
} from '@ah/products/lasertag/domain/arena';
import {
  AhAlert,
  AhCheckItem,
  AhFoldSection,
  AhProgressBar,
  AhSegmentedControl,
} from '@ah/ui';
import { BarqI18n } from '../../i18n/barq-i18n';
import { VenueDesk } from '../../state/venue-desk';
import { TeamI18n } from '../team-i18n';
import { WayDesk } from './way-desk';
import { WayWords } from './way-words';

type Shown = Aspect | 'all';
/** The steps that say what the law asks. */
const LAW: readonly WayId[] = ['law-asked', 'toy-law', 'minors-law'];

/**
 * From one kit on a table to a company, in one place (ADR-0073): seven stages,
 * what shows that each one is finished, and for every step the page or the
 * guide where it is done. One kind of step can be read alone, from its
 * start to its finish.
 */
@Component({
  selector: 'lt-way-page',
  imports: [
    AhAlert,
    AhCheckItem,
    AhFoldSection,
    AhProgressBar,
    AhSegmentedControl,
    RouterLink,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './way-page.html',
  styleUrls: [
    '../../screens/screen.scss',
    '../pages/pages.scss',
    './way-page.scss',
  ],
})
export class WayPage {
  protected readonly i18n = inject(BarqI18n);
  protected readonly team = inject(TeamI18n);
  protected readonly venue = inject(VenueDesk);
  protected readonly way = inject(WayDesk);
  private readonly words = inject(WayWords);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly locked = computed(
    () => !this.venue.manager() || this.venue.busy(),
  );

  /** Everything, or one kind of step from its start to its finish. */
  protected readonly shown = signal<Shown>('all');
  protected readonly kinds = computed(() => {
    const t = this.team.t().way.aspects;
    return (['all', ...ASPECTS] as const).map((value) => ({
      value,
      label: t[value],
    }));
  });

  protected readonly stages = computed(() => {
    const t = this.team.t().way;
    const phases = this.way.phases() ?? [];
    const shown = this.shown();
    const n = (value: number) => this.i18n.num(value);
    return phases.map((phase, i) => {
      const { title, goal, goOn } = t.phases[phase.id];
      const lines = phase.lines.filter(
        (l) => shown === 'all' || l.aspect === shown,
      );
      const done = lines.filter((l) => l.done).length;
      return {
        id: phase.id,
        number: n(i + 1),
        heading: t.numbered(n(i + 1), title),
        name: t.stageOf(
          n(i + 1),
          title,
          n(phase.lines.length - phase.left),
          n(phase.lines.length),
        ),
        goal,
        goOn,
        law: lines.some((l) => LAW.includes(l.id)),
        finished: phase.left === 0,
        current: phase.id === this.way.now()?.id,
        sum:
          done === lines.length ? t.stageDone : t.sum(n(done), n(lines.length)),
        lines: lines.map((line) => this.line(line)),
      };
    });
  });
  protected readonly now = computed(
    () => this.stages().find((s) => s.current) ?? null,
  );
  protected readonly next = computed(() => {
    const next = this.way.next();
    return next && this.line(next);
  });

  private readonly ready = computed(() => this.way.phases() !== null);
  /**
   * The stages someone sees unfolded: at first the one to work on. Read
   * once: ticking its last step must not fold it under a finger.
   */
  protected readonly open = linkedSignal<boolean, ReadonlySet<PhaseId>>({
    source: this.ready,
    computation: () => {
      const now = untracked(this.way.now);
      return new Set(now ? [now.id] : []);
    },
  });

  constructor() {
    void this.way.load();
  }

  private line(line: WayLine) {
    const { label, hint } = this.words.of(line.id);
    const t = this.team.t().venue;
    return {
      ...line,
      label,
      hint: line.at
        ? `${hint} ${t.doneOn(this.i18n.day(line.at.slice(0, 10)))}`
        : hint,
      links: this.words.links(line.id),
    };
  }

  protected fold(id: PhaseId, open: boolean): void {
    const next = new Set(this.open());
    if (open) next.add(id);
    else next.delete(id);
    this.open.set(next);
  }

  /** Goes to a stage, and opens it. */
  protected show(id: PhaseId): void {
    this.shown.set('all');
    this.fold(id, true);
    const stage = this.host.nativeElement.querySelector(`#stage-${id}`);
    stage?.scrollIntoView?.({ block: 'start' });
    stage?.querySelector('button')?.focus({ preventScroll: true });
  }

  protected async tick(id: WayId, done: boolean): Promise<void> {
    await this.venue.manage((api, slug) =>
      api.setCheck(slug, id as WayManual, done),
    );
  }
}
