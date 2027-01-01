import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  untracked,
} from '@angular/core';
import {
  currentSkill,
  type Material,
  materialSkill,
} from '@ah/products/studytrack/domain';
import { StudyPrefs } from '../state/study-prefs';
import { StudyStore } from '../state/study-store';
import { FoldCard } from '../ui/fold-card';
import { F } from '../ui/format';
import { provideTutor, Tutor } from './tutor';
import { TutorPanel } from './tutor-panel';

const KEY = 'study:explain';

/**
 * Explain (ADR-0053) for a material studied outside the app: the Study
 * and Watch views can't read a website or a video, so the learner pastes
 * the passage. Folded, nothing of it runs: Ollama isn't even looked for.
 */
@Component({
  selector: 'st-tutor-fold',
  imports: [FoldCard, TutorPanel],
  providers: [provideTutor()],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <st-fold-card
      heading="Explain a passage"
      summary="Ask an AI about what you're reading"
      [key]="key"
      [foldedByDefault]="true"
    >
      @if (open()) {
        @defer (on immediate) {
          <st-tutor />
        } @placeholder {
          <p class="st-small st-muted">Opening…</p>
        } @error {
          <p class="st-small" role="alert">
            Couldn't load this. Check your connection, then open it again.
          </p>
        }
      }
    </st-fold-card>
  `,
  styles: `
    :host {
      display: block;
      margin-block-start: var(--space-4);
    }

    p {
      margin: 0;
    }
  `,
})
export class TutorFold {
  private readonly prefs = inject(StudyPrefs);
  private readonly tutor = inject(Tutor);
  private readonly store = inject(StudyStore);
  readonly material = input.required<Material>();
  protected readonly key = KEY;
  protected readonly open = computed(() => !this.prefs.folded(KEY, true));
  private readonly materialId = computed(() => this.material().id);

  constructor() {
    // Another material starts afresh; an edit to this one doesn't.
    effect(() => {
      this.materialId();
      untracked(() => {
        const m = this.material();
        this.tutor.clear();
        this.tutor.material.set({
          title: m.title,
          skill: F.skill(
            materialSkill(
              this.store.state(),
              m,
              currentSkill(this.store.model()),
            ),
            this.store.state(),
          ),
        });
      });
    });
  }
}
