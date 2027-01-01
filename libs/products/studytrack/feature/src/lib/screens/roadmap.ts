import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  Injector,
  input,
  linkedSignal,
  viewChild,
} from '@angular/core';
import {
  currentSkill,
  currentTitle,
  firstDays,
  formatDay,
  formatWeekday,
  gateCount,
  gateStanding,
  needsOf,
  parkedSkills,
  parseDay,
  phasesOf,
  phaseHours,
  planSkills,
  plural,
  shortName,
  stageOf,
  titleLadder,
  weeklySkills,
} from '@ah/products/studytrack/domain';
import { AhRouteMap, type AhRouteLine } from '@ah/ui';
import { TitleLadder } from '../roadmap/title-ladder';
import { WeeklyLoop } from '../roadmap/weekly-loop';
import { StudyStore } from '../state/study-store';
import { FoldAll, FoldCard } from '../ui/fold-card';
import { F } from '../ui/format';
import { GateChecks } from '../ui/gate-checks';
import { ParkedList } from '../ui/parked-list';
import { SkillGuideView } from '../ui/skill-guide';

export const ROADMAP_CARDS = [
  ['roadmap:titles', false],
  ['roadmap:week', false],
  ['roadmap:parked', true],
] as const;

const gateId = (phase: number) => `gate-${phase}`;

/**
 * The whole plan on one page (ADR-0059): every skill as a stop on a metro
 * map, what each builds on and opens, the gates, the job title each step
 * brings, and what runs every week beside it.
 */
@Component({
  selector: 'st-roadmap',
  imports: [
    AhRouteMap,
    FoldAll,
    FoldCard,
    GateChecks,
    ParkedList,
    SkillGuideView,
    TitleLadder,
    WeeklyLoop,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './roadmap.html',
  styleUrl: './roadmap.scss',
})
export class RoadmapScreen {
  protected readonly store = inject(StudyStore);
  private readonly injector = inject(Injector);
  private readonly detail = viewChild<ElementRef<HTMLElement>>('detail');
  protected readonly f = F;
  protected readonly cards = ROADMAP_CARDS;

  /** The stop a link asks for, from the address: `?stop=14`. */
  readonly stop = input<string>();
  protected readonly selected = linkedSignal<string | null>(
    () => this.stop() ?? null,
  );

  protected readonly lines = computed<readonly AhRouteLine[]>(() => {
    const state = this.store.state();
    const model = this.store.model();
    const first = firstDays(model);
    return phasesOf(state).map((p, i) => {
      const hours = phaseHours(state, model, p.n);
      const checks = gateCount(state, p);
      return {
        id: `phase-${p.n}`,
        label: p.name,
        mark: String(p.at),
        note: `${F.h(hours.done)} of ${F.h(hours.total)} h`,
        color: `var(--st-p${p.tone})`,
        stops: [
          ...planSkills(state, p.n).map(({ n }) => {
            const stage = stageOf(state, model, n);
            const logged = model.logged[n] ?? 0;
            const estimate = model.estimate[n];
            const from = first[n];
            return {
              id: String(n),
              label: shortName(state, n),
              mark: String(n),
              note:
                stage === 'done'
                  ? formatDay(parseDay(state.done[n]))
                  : logged
                    ? `${F.h(logged)} of ${F.h(estimate)} h`
                    : `${F.h(estimate)} h${from === undefined ? '' : `, from ${F.whole(formatDay(from))}`}`,
              state:
                stage === 'done' || stage === 'current' || stage === 'started'
                  ? stage
                  : ('waiting' as const),
              progress: estimate ? Math.min(1, logged / estimate) : 0,
              needs: needsOf(state, n).map((l) => String(l.skill)),
            };
          }),
          {
            id: gateId(p.n),
            label: `Gate ${p.at}`,
            mark: `G${p.at}`,
            note: `${F.whole(formatDay(model.targets.gates[i]))}, ${F.whole(`${checks.done} of ${checks.total}`)}`,
            kind: 'gate' as const,
            state:
              checks.total && checks.done === checks.total
                ? ('done' as const)
                : checks.done
                  ? ('started' as const)
                  : ('waiting' as const),
          },
        ],
      };
    });
  });

  /** Where the learner is: the skill to study now, or the last gate. */
  protected readonly start = computed(() =>
    String(
      currentSkill(this.store.model()) ??
        gateId(phasesOf(this.store.state()).at(-1)?.n ?? 1),
    ),
  );

  /** The skill behind a stop, or null for a gate. */
  protected skillOf(stop: string): number | null {
    const n = Number(stop);
    return Number.isInteger(n) ? n : null;
  }

  protected gateOf(stop: string) {
    const phases = phasesOf(this.store.state());
    const phase = phases.find((p) => gateId(p.n) === stop) ?? phases[0];
    const model = this.store.model();
    const projected = model.gates[phase.at - 1];
    const target = model.targets.gates[phase.at - 1];
    return {
      phase,
      standing: gateStanding(projected === null ? null : projected - target),
      dates: `Target ${formatWeekday(target)}, projected ${projected === null ? 'unknown' : formatWeekday(projected)}`,
    };
  }

  /** Goes to a skill on the map, from a link elsewhere on the page. */
  protected show(skill: number): void {
    this.selected.set(String(skill));
    afterNextRender(() => this.detail()?.nativeElement.focus(), {
      injector: this.injector,
    });
  }

  /** The title in reach and the next one, or what is added to the same. */
  protected readonly titles = computed(() => {
    const { title, plus, next } = currentTitle(this.store.state());
    const added = plus && `+ ${plus}`;
    if (!next) return { now: title, added, next: null };
    const same = next.title === title;
    const nextAdds = next.plus && `+ ${next.plus}`;
    return {
      now: title,
      added,
      next: {
        name: same ? nextAdds : next.title,
        added: same ? '' : nextAdds,
        after: F.short(next.skill.n, this.store.state()),
        skill: next.skill.n,
      },
    };
  });

  /** What runs beside the plan, by name; empty when all of it is parked. */
  protected readonly weekly = computed(() =>
    weeklySkills(this.store.state())
      .map((s) => shortName(this.store.state(), s.n))
      .join(', '),
  );

  protected readonly summaries = computed(() => {
    const state = this.store.state();
    const ladder = titleLadder(state);
    return {
      titles: `${ladder.filter((r) => r.reached).length} of ${plural(ladder.length, 'title')} in reach`,
      parked: plural(parkedSkills(state).length, 'skill'),
    };
  });
}
