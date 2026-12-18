import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  allMaterials,
  ANSWER_MAX,
  type Card,
  currentSkill,
  dueCards,
  type Grade,
  GRADE_NAMES,
  GRADES,
  nextDue,
  nextIntervals,
  parseDay,
  QUESTION_MAX,
  reviewStats,
} from '@ah/products/studytrack/domain';
import { AhButton } from '@ah/ui';
import { StudyActions } from '../state/study-actions';
import { StudyStore } from '../state/study-store';
import { FoldAll, FoldCard } from '../ui/fold-card';
import { F } from '../ui/format';
import { SkillSelect } from '../ui/skill-select';

export const REVIEW_CARDS = [
  ['review:add-a-card', false],
  ['review:all-cards', false],
] as const;

/** `3` days as "3 days", `1` as "tomorrow". */
export function inDays(days: number): string {
  if (days <= 0) return 'today';
  if (days === 1) return 'tomorrow';
  if (days < 30) return `${days} days`;
  if (days < 365) return `${Math.round(days / 30)} mo`;
  return '1 year';
}

/**
 * Review (ADR-0038): today's cards, one at a time. The learner answers in
 * their head, says whether they know it, sees the answer, then grades it;
 * the grade sets the next review. Below, a card can be added, and every
 * card is listed to edit or delete.
 */
@Component({
  selector: 'st-review',
  imports: [AhButton, FoldAll, FoldCard, RouterLink, SkillSelect],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './review.html',
  host: { '(document:keydown)': 'key($event)' },
  styles: `
    .head {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-3);
      align-items: end;
      justify-content: space-between;
    }

    .layout {
      display: grid;
      grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr);
      gap: var(--space-4);
      align-items: start;

      @media (width <= 900px) {
        grid-template-columns: minmax(0, 1fr);
      }
    }

    .col {
      display: grid;
      gap: var(--space-4);
      min-inline-size: 0;
    }

    .meta {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-2) var(--space-3);
      align-items: center;
      justify-content: space-between;
    }

    .question {
      margin: var(--space-4) 0;
      font-size: var(--font-size-500);
      font-weight: var(--font-weight-semibold);
      line-height: 1.35;
      overflow-wrap: anywhere;
      white-space: pre-line;
    }

    .answer {
      margin: 0 0 var(--space-4);
      padding: var(--space-3) var(--space-4);
      border-inline-start: 0.25rem solid var(--color-accent-default);
      border-radius: var(--radius-md);
      background: var(--color-bg-canvas);
      overflow-wrap: anywhere;
      white-space: pre-line;

      &:focus-visible {
        outline: 2px solid var(--color-focus-ring);
        outline-offset: 2px;
      }
    }

    .ask {
      margin: 0 0 var(--space-3);
    }

    .row {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-2);
    }

    .grades {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: var(--space-2);

      @media (width <= 420px) {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }

      button {
        display: grid;
        gap: 0.125rem;
        justify-items: center;
        min-block-size: 3.25rem;
        padding: var(--space-2);
        border: var(--border-width-hairline) solid var(--color-border-control);
        border-radius: var(--radius-md);
        background: var(--color-bg-surface);
        color: var(--color-text-default);
        font: inherit;
        font-weight: var(--font-weight-semibold);
        cursor: pointer;

        &:hover {
          border-color: var(--color-border-strong);
        }

        &:focus-visible {
          outline: 2px solid var(--color-focus-ring);
          outline-offset: 2px;
        }

        small {
          color: var(--color-text-muted);
          font-weight: var(--font-weight-regular);
        }
      }

      .again {
        border-color: var(--color-danger-default);
      }
    }

    .keys {
      margin: var(--space-3) 0 0;
    }

    .stats {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: var(--space-3);
      margin: 0;

      div {
        display: grid;
        gap: 0.125rem;
      }

      dt {
        color: var(--color-text-muted);
        font-size: var(--font-size-100);
      }

      dd {
        margin: 0;
        font-size: var(--font-size-400);
        font-weight: 800;
      }
    }

    .why {
      margin: var(--space-3) 0 0;
    }

    .list {
      display: grid;
      gap: var(--space-2);
      margin: 0;
      padding: 0;
      list-style: none;

      li {
        display: grid;
        gap: var(--space-1);
        padding-block: var(--space-2);
        border-block-end: var(--border-width-hairline) solid
          var(--color-border-default);
      }
    }

    .item {
      display: flex;
      gap: var(--space-2);
      align-items: start;
      justify-content: space-between;

      .q {
        overflow-wrap: anywhere;
      }
    }

    .edit {
      display: grid;
      gap: var(--space-2);
    }

    .st-empty {
      margin: 0;
    }

    .card-title {
      margin: 0 0 var(--space-3);
      font-size: var(--font-size-400);
      font-weight: 800;
    }

    .textlink {
      min-block-size: 1.5rem;
      padding: 0;
      border: 0;
      background: none;
      font: inherit;
      text-decoration: underline;
      cursor: pointer;
    }
  `,
})
export class ReviewScreen {
  protected readonly store = inject(StudyStore);
  private readonly actions = inject(StudyActions);
  protected readonly f = F;
  protected readonly cards = REVIEW_CARDS;
  protected readonly grades = GRADES;
  protected readonly gradeNames = GRADE_NAMES;
  protected readonly questionMax = QUESTION_MAX;
  protected readonly answerMax = ANSWER_MAX;
  protected readonly inDays = inDays;

  private readonly today = computed(() => this.store.model().todayIso);
  protected readonly queue = computed(() =>
    dueCards(this.store.state().cards, this.today()),
  );
  protected readonly card = computed<Card | null>(
    () => this.queue()[0] ?? null,
  );
  /** Reviewed since this view opened, for "2 of 7". */
  protected readonly reviewed = signal(0);
  protected readonly revealed = signal(false);
  /** What the learner said before the answer: null while not asked. */
  protected readonly sure = signal<boolean | null>(null);

  protected readonly intervals = computed(() => {
    const c = this.card();
    return c ? nextIntervals(c, this.today()) : null;
  });
  protected readonly source = computed(() => {
    const id = this.card()?.m;
    if (!id) return null;
    return (
      allMaterials(this.store.state()).find((m) => m.id === id)?.title ?? null
    );
  });
  protected readonly stats = computed(() =>
    reviewStats(this.store.state().cards, this.today()),
  );
  protected readonly next = computed(() =>
    nextDue(this.store.state().cards, this.today()),
  );
  protected readonly sub = computed(() => {
    const due = this.queue().length;
    const all = this.stats().cards;
    if (!all) return 'No cards yet';
    return `${due ? F.plural(due, 'card') + ' due today' : 'Nothing due today'} · ${F.plural(all, 'card')} in all`;
  });

  /** Every card, the soonest due first. */
  protected readonly all = computed(() =>
    [...this.store.state().cards].sort(
      (a, b) => a.due.localeCompare(b.due) || a.at - b.at,
    ),
  );
  protected readonly editing = signal<string | null>(null);
  protected readonly editQ = signal('');
  protected readonly editA = signal('');

  // The add form.
  protected readonly addSkill = signal<number | null>(null);
  protected readonly skillValue = computed(
    () => this.addSkill() ?? currentSkill(this.store.model()) ?? 1,
  );
  protected readonly addQ = signal('');
  protected readonly addA = signal('');

  protected dueIn(card: Card): string {
    const days = parseDay(card.due) - parseDay(this.today());
    return days <= 0 ? 'due today' : `in ${inDays(days)}`;
  }

  protected say(sure: boolean): void {
    this.sure.set(sure);
    this.revealed.set(true);
  }

  protected grade(g: Grade): void {
    const c = this.card();
    if (!c || !this.revealed()) return;
    this.actions.reviewCard(c.id, g, this.sure());
    this.reviewed.update((n) => n + 1);
    this.revealed.set(false);
    this.sure.set(null);
  }

  /**
   * K: I know it, N or Space: not sure; then 1 to 4 to grade. Not while
   * typing, and not with a modifier.
   */
  protected key(event: KeyboardEvent): void {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const target = event.target;
    if (
      target instanceof Element &&
      target.closest(
        'input, select, textarea, button, a, [contenteditable], dialog',
      )
    ) {
      return;
    }
    if (!this.card()) return;
    if (!this.revealed()) {
      if (event.key === 'k' || event.key === 'K') this.say(true);
      else if (event.key === 'n' || event.key === 'N' || event.key === ' ')
        this.say(false);
      else return;
      event.preventDefault();
      return;
    }
    const g = Number(event.key);
    if (g >= 1 && g <= 4) {
      event.preventDefault();
      this.grade(g as Grade);
    }
  }

  protected add(): void {
    if (this.actions.addCard(this.skillValue(), this.addQ(), this.addA())) {
      this.addQ.set('');
      this.addA.set('');
    }
  }

  protected startEdit(card: Card): void {
    this.editing.set(card.id);
    this.editQ.set(card.q);
    this.editA.set(card.a);
  }

  protected saveEdit(id: string): void {
    if (this.actions.editCard(id, this.editQ(), this.editA())) {
      this.editing.set(null);
    }
  }

  protected remove(id: string): void {
    this.actions.deleteCard(id);
    if (this.editing() === id) this.editing.set(null);
  }

  protected value(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }
}
