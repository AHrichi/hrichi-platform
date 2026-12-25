import { NgTemplateOutlet } from '@angular/common';
import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DOCUMENT,
  ElementRef,
  inject,
  Injector,
  input,
  linkedSignal,
  output,
  signal,
  untracked,
  viewChildren,
} from '@angular/core';
import type { Block, Lesson } from '@ah/products/studylm/lessons';
import type { CheckRecord } from '../checks/check-shared';
import { injectReducedMotion } from '../player/reduced-motion';
import type { SeekRequest } from '../player/stepped-visual';
import { LessonBlock } from './lesson-block';
import {
  buildPath,
  checkLabel,
  checksToRevisit,
  describeStop,
  FINISH,
  indexOfPlace,
  isCheck,
  type LessonStop,
  lessonStops,
  needsAnotherGo,
  openingPlace,
  RECALL,
  START,
} from './lesson-path';
import { RecallCards } from './recall-cards';

/** What a learner has done in a lesson, kept on their device. */
export interface LessonProgressState {
  steps: Record<string, number>;
  checks: Record<string, CheckRecord>;
  completedAt: string | null;
  /** The screen they are on; absent in progress saved before it was kept. */
  place?: string | null;
}

/** A screen the learner didn't follow, for the AI to put another way. */
export interface ExplainRequest {
  title: string;
  text: string;
}

/** What the main button does now, and how it says so. */
interface MainAction {
  label: string;
  /** Moving on without doing what the screen asks: allowed, never pushed. */
  quiet: boolean;
  disabled: boolean;
  run: () => void;
}

/** The part after the lesson's own sections. */
const WRAP_UP = '@wrap-up';

/** One of the lesson's own screens, not its start or its wrap-up. */
const isTaught = (stop: LessonStop): boolean =>
  stop.kind === 'learn' || stop.kind === 'check';

const INTENTS: Record<string, string> = {
  hook: 'Why it matters',
  explain: 'How it works',
  example: 'See it in action',
  practice: 'Your turn',
  recap: 'Check yourself',
};

/**
 * A lesson, one small screen at a time: an idea or a question, then one
 * button to go on. Questions missed or skipped come back at the end, then
 * the lesson's cards are recalled from memory. The whole lesson can also be
 * read on one page.
 *
 * Every answer, the step each visual was left on and the screen are
 * reported as progress, so a reload reopens where the learner was.
 */
@Component({
  selector: 'sl-lesson-view',
  imports: [LessonBlock, NgTemplateOutlet, RecallCards],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './lesson-view.html',
  styleUrl: './lesson-view.scss',
})
export class LessonView {
  /** Lessons saved by early versions, or synced from them, can lack these. */
  readonly lesson = input.required<Lesson, Lesson>({
    transform: (lesson) => ({
      ...lesson,
      cards: lesson.cards ?? [],
      objectives: lesson.objectives ?? [],
    }),
  });
  readonly progress = input<LessonProgressState | null>(null);
  /** More of the lesson is on its way, so it can't be finished yet. */
  readonly writing = input(false);
  /** Offers to explain a screen another way. */
  readonly canExplain = input(false);
  readonly progressChange = output<LessonProgressState>();
  readonly explain = output<ExplainRequest>();

  private readonly document = inject(DOCUMENT);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  private readonly reducedMotion = injectReducedMotion();

  protected readonly checks = linkedSignal<Record<string, CheckRecord>>(
    () => this.progress()?.checks ?? {},
  );
  protected readonly steps = linkedSignal<Record<string, number>>(
    () => this.progress()?.steps ?? {},
  );
  protected readonly completedAt = linkedSignal(
    () => this.progress()?.completedAt ?? null,
  );
  /** Worked out once per lesson, so progress synced in never moves the learner. */
  private readonly place = linkedSignal<string, string>({
    source: () => this.lesson().id,
    computation: () =>
      untracked(() => openingPlace(this.lesson(), this.progress())),
  });
  /**
   * The questions that come back, fixed when the learner reaches them. Until
   * then none are counted, so a lesson never looks longer than it is.
   */
  private readonly again = linkedSignal<string, string[]>({
    source: () => this.lesson().id,
    computation: () =>
      untracked(() =>
        lessonStops(this.lesson()).some((stop) => stop.id === this.place()) ||
        this.place() === START
          ? []
          : checksToRevisit(this.lesson(), this.checks()),
      ),
  });
  /** Answers given the second time round, so each comes back unanswered. */
  private readonly againAnswers = signal<Record<string, CheckRecord>>({});

  protected readonly path = computed(() =>
    buildPath(this.lesson(), this.again(), this.writing()),
  );
  protected readonly index = computed(() =>
    Math.max(0, indexOfPlace(this.path(), this.place())),
  );
  protected readonly stop = computed(() => this.path()[this.index()]);
  /** Keyed by screen too: a question that comes back starts afresh. */
  protected readonly shown = computed(() => {
    const { id, blocks } = this.stop();
    return blocks.map((block) => ({ key: `${id}/${block.id}`, block }));
  });

  protected readonly wholePage = signal(false);
  protected readonly contentsOpen = signal(false);
  protected readonly recalled = signal(false);
  protected readonly seeks = signal<Record<string, SeekRequest>>({});
  protected readonly answered = computed(
    () => new Set(Object.keys(this.checks())),
  );

  private readonly rendered = viewChildren(LessonBlock);
  private readonly visual = computed(
    () =>
      this.rendered()
        .map((block) => block.visual())
        .find((visual) => visual) ?? null,
  );
  protected readonly canSkipAhead = computed(
    () => this.visual()?.timeline.canForward() ?? false,
  );

  protected readonly heading = computed(() => {
    const stop = this.stop();
    switch (stop.kind) {
      case 'start':
        return { eyebrow: null, title: null };
      case 'recall':
        return { eyebrow: 'Before you go', title: 'Say it from memory' };
      case 'finish':
        return { eyebrow: null, title: 'Lesson finished' };
      case 'again':
        return { eyebrow: 'Another go', title: stop.section?.title ?? '' };
      default:
        return {
          eyebrow: INTENTS[stop.section?.intent ?? ''] ?? null,
          title: stop.section?.title ?? '',
        };
    }
  });

  /** Each section, and the wrap-up, with how much of it is behind. */
  protected readonly parts = computed(() => {
    const path = this.path();
    const at = this.index();
    const parts: {
      id: string;
      title: string;
      first: string;
      total: number;
      behind: number;
      current: boolean;
    }[] = [];
    path.forEach((stop, i) => {
      if (stop.kind === 'start' || stop.kind === 'finish') return;
      const own = isTaught(stop);
      const id = own && stop.section ? stop.section.id : WRAP_UP;
      let part = parts.at(-1);
      if (part?.id !== id) {
        part = {
          id,
          title: own && stop.section ? stop.section.title : 'Wrap-up',
          first: stop.id,
          total: 0,
          behind: 0,
          current: false,
        };
        parts.push(part);
      }
      part.total++;
      if (i < at) part.behind++;
      if (i === at) part.current = true;
    });
    return parts;
  });
  protected readonly percent = computed(() =>
    Math.round((this.index() / (this.path().length - 1 || 1)) * 100),
  );
  protected readonly where = computed(
    () => `Screen ${this.index() + 1} of ${this.path().length}`,
  );
  protected readonly screens = computed(
    () => lessonStops(this.lesson()).length,
  );

  protected readonly action = computed<MainAction>(() => {
    const stop = this.stop();
    const go = (label: string, quiet = false): MainAction => ({
      label,
      quiet,
      disabled: false,
      run: () => this.next(),
    });
    if (stop.kind === 'start') {
      return this.completedAt()
        ? { ...go('Go through it again'), run: () => this.practiseAgain() }
        : go('Start');
    }
    if (this.canSkipAhead()) {
      return {
        ...go('Next step'),
        run: () => this.visual()?.timeline.forward(),
      };
    }
    if (this.writing() && this.index() === this.path().length - 1) {
      return { ...go('Writing the next part…', true), disabled: true };
    }
    if (stop.kind === 'recall') {
      return this.recalled() ? go('Finish') : go('Skip the cards', true);
    }
    const records = stop.kind === 'again' ? this.againAnswers() : this.checks();
    if (!stop.checks.every((id) => records[id]))
      return go('Skip for now', true);
    // After a miss, trying again leads; going on is still allowed.
    return go(
      'Continue',
      stop.checks.some((id) => !records[id].correct),
    );
  });

  protected readonly results = computed(() => {
    const checks = this.checks();
    const blocks = this.lesson()
      .sections.flatMap((section) => section.blocks)
      .filter(isCheck);
    const shaky = blocks.filter((b) => needsAnotherGo(checks[b.id]));
    return {
      total: blocks.length,
      right: blocks.length - shaky.length,
      shaky: shaky.map((b) => ({ id: b.id, label: checkLabel(b) })),
    };
  });
  protected readonly keyIdeas = computed(() =>
    this.lesson()
      .sections.flatMap((section) => section.blocks)
      .flatMap((block) =>
        block.kind === 'callout' && block.tone === 'key-idea'
          ? { id: block.id, text: block.text }
          : [],
      ),
  );

  protected record(stop: LessonStop | null, id: string): CheckRecord | null {
    const records =
      stop?.kind === 'again' ? this.againAnswers() : this.checks();
    return records[id] ?? null;
  }

  protected onAnswered(
    stop: LessonStop | null,
    id: string,
    record: CheckRecord,
  ): void {
    const before = this.checks()[id];
    const secondRound = stop?.kind === 'again';
    if (secondRound) {
      this.againAnswers.update((all) => ({ ...all, [id]: record }));
    }
    // Right at a second try still comes back once; right then settles it.
    const missed =
      !record.correct ||
      (!secondRound && before !== undefined && needsAnotherGo(before));
    this.checks.update((all) => ({ ...all, [id]: { ...record, missed } }));
    this.emit();
    // What it says, and what to do about it, may be below the fold.
    afterNextRender(
      () =>
        this.scrollTo(
          this.document
            .getElementById(`block-${id}`)
            ?.querySelector<HTMLElement>('sl-check-feedback') ?? null,
          'nearest',
        ),
      { injector: this.injector },
    );
  }

  protected onStep(id: string, index: number): void {
    if ((this.steps()[id] ?? -1) === index) return;
    this.steps.update((steps) => ({ ...steps, [id]: index }));
    this.emit();
  }

  /** Shows the visual a prediction was about, at the step that answers it. */
  protected reveal(block: Block): void {
    if (block.kind !== 'predict' || !block.reveal) return;
    const { block: target, step } = block.reveal;
    const seeks = { [target]: { step, at: Date.now() } };
    if (this.wholePage()) {
      this.seeks.set(seeks);
      this.scrollTo(this.document.getElementById(`block-${target}`));
      return;
    }
    const stop = this.path().find((s) => s.blocks.some((b) => b.id === target));
    if (stop) this.goTo(stop.id, seeks);
  }

  protected goTo(id: string, seeks: Record<string, SeekRequest> = {}): void {
    this.seeks.set(seeks);
    this.contentsOpen.set(false);
    this.wholePage.set(false);
    if (id === RECALL) this.recalled.set(false);
    if (id === FINISH) this.completedAt.set(new Date().toISOString());
    this.place.set(id);
    this.emit();
    this.toTop();
  }

  protected goToCheck(id: string): void {
    const stop = this.path().find(
      (s) => s.kind !== 'again' && s.checks.includes(id),
    );
    if (!stop) return;
    // Asked again, not shown the old answer.
    this.checks.update((all) =>
      Object.fromEntries(Object.entries(all).filter(([key]) => key !== id)),
    );
    this.goTo(stop.id);
  }

  protected back(): void {
    const stop = this.path()[this.index() - 1];
    if (stop) this.goTo(stop.id);
  }

  protected next(): void {
    const after = this.path()[this.index() + 1];
    if (!after) return;
    if (isTaught(this.stop()) && !isTaught(after)) this.wrapUp();
    else this.goTo(after.id);
  }

  protected goToPart(part: { id: string; first: string }): void {
    if (part.id === WRAP_UP && isTaught(this.stop())) this.wrapUp();
    else this.goTo(part.first);
  }

  /** On to what follows the lesson, now that what comes back is known. */
  private wrapUp(): void {
    this.againAnswers.set({});
    this.again.set(checksToRevisit(this.lesson(), this.checks()));
    const first = this.path().find(
      (stop) => stop.kind !== 'start' && !isTaught(stop),
    );
    if (first) this.goTo(first.id);
  }

  /** Another round from the start, with every question asked afresh. */
  protected practiseAgain(): void {
    this.checks.set({});
    this.steps.set({});
    this.againAnswers.set({});
    this.again.set([]);
    this.goTo(this.path()[1]?.id ?? START);
  }

  protected askToExplain(): void {
    const stop = this.stop();
    this.explain.emit({
      title: stop.section?.title ?? this.lesson().title,
      text: describeStop(stop),
    });
  }

  protected showWholePage(): void {
    this.contentsOpen.set(false);
    this.seeks.set({});
    this.wholePage.set(true);
    this.toTop();
  }

  protected showOneAtATime(): void {
    this.wholePage.set(false);
    this.toTop();
  }

  /** The new screen starts at its top, if that has scrolled out of sight. */
  private toTop(): void {
    afterNextRender(
      () => {
        const host = this.host.nativeElement;
        if (host.getBoundingClientRect().top < 0) this.scrollTo(host);
      },
      { injector: this.injector },
    );
  }

  private scrollTo(
    element: HTMLElement | null,
    block: ScrollLogicalPosition = 'start',
  ): void {
    element?.scrollIntoView?.({
      behavior: this.reducedMotion() ? 'auto' : 'smooth',
      block,
    });
  }

  private emit(): void {
    this.progressChange.emit({
      steps: this.steps(),
      checks: this.checks(),
      completedAt: this.completedAt(),
      place: this.place(),
    });
  }
}
