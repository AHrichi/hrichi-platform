import {
  ChangeDetectionStrategy,
  Component,
  input,
  output,
  viewChild,
} from '@angular/core';
import type { Block } from '@ah/products/studylm/lessons';
import { CategorizeCheck, OrderStepsCheck } from '../checks/arrange-checks';
import type { CheckRecord } from '../checks/check-shared';
import { PredictCheck, QuizCheck } from '../checks/choice-checks';
import {
  ClozeCheck,
  ParsonsCheck,
  PredictOutputCheck,
} from '../checks/code-checks';
import { SelfExplainCheck } from '../checks/self-explain-check';
import { type SeekRequest, SteppedVisual } from '../player/stepped-visual';
import { MarkdownView } from '../text/markdown-view';
import { ChartView } from '../visuals/chart-view';

const TONES: Record<string, { label: string; icon: string }> = {
  'key-idea': { label: 'Key idea', icon: '💡' },
  analogy: { label: 'Think of it like this', icon: '🔁' },
  pitfall: { label: 'Watch out', icon: '⚠️' },
  tip: { label: 'Tip', icon: '✨' },
  definition: { label: 'What the word means', icon: '📖' },
};

/** Any one block of a lesson: text, a visual or a check. */
@Component({
  selector: 'sl-lesson-block',
  imports: [
    CategorizeCheck,
    ChartView,
    ClozeCheck,
    MarkdownView,
    OrderStepsCheck,
    ParsonsCheck,
    PredictCheck,
    PredictOutputCheck,
    QuizCheck,
    SelfExplainCheck,
    SteppedVisual,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './lesson-block.html',
  styleUrl: './lesson-block.scss',
})
export class LessonBlock {
  readonly block = input.required<Block>();
  /** The saved answer, for a check. */
  readonly record = input<CheckRecord | null>(null);
  /** Checks already answered: visuals no longer wait for them. */
  readonly done = input<ReadonlySet<string>>(new Set());
  /** The step a visual opens on. */
  readonly start = input(-1);
  readonly seek = input<SeekRequest | null>(null);

  readonly answered = output<CheckRecord>();
  readonly reveal = output<void>();
  readonly step = output<number>();

  /** The stepped visual, when this block is one. */
  readonly visual = viewChild(SteppedVisual);

  protected readonly tones = TONES;
}
