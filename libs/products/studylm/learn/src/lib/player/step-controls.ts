import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { SPEEDS, type StepTimeline } from './step-timeline';

/**
 * Back, forward, play, scrub and speed for one stepped visual. The keys
 * (←, →, Space, Home, End) are handled by the visual around it, so they work
 * wherever focus is inside it.
 */
@Component({
  selector: 'sl-step-controls',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let t = timeline();
    <div class="buttons">
      <button
        type="button"
        class="icon"
        (click)="t.first()"
        [disabled]="!t.canBack()"
        aria-label="Back to the start"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M6 5v14M19 5l-9 7 9 7z" />
        </svg>
      </button>
      <button
        type="button"
        class="icon"
        (click)="t.back()"
        [disabled]="!t.canBack()"
        aria-label="Previous step"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M15 5l-7 7 7 7" />
        </svg>
      </button>
      <button
        type="button"
        class="icon"
        (click)="t.forward()"
        [disabled]="!t.canForward()"
        aria-label="Next step"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M9 5l7 7-7 7" />
        </svg>
      </button>
      <button
        type="button"
        class="play"
        (click)="t.toggle()"
        [disabled]="
          !t.playing() && !t.canForward() && t.index() < t.count() - 1
        "
      >
        <svg viewBox="0 0 24 24" aria-hidden="true" class="solid">
          @if (t.playing()) {
            <path d="M7 5h4v14H7zM14 5h4v14h-4z" />
          } @else {
            <path d="M8 5l11 7-11 7z" />
          }
        </svg>
        {{ t.playing() ? 'Pause' : 'Play' }}
      </button>
    </div>
    <input
      class="scrub"
      type="range"
      min="-1"
      [max]="t.count() - 1"
      [value]="t.index()"
      (input)="scrub($event)"
      aria-label="Step"
      [attr.aria-valuetext]="
        t.index() < 0 ? 'Before the first step' : 'Step ' + (t.index() + 1)
      "
    />
    <select (change)="setSpeed($event)" aria-label="Speed">
      @for (speed of speeds; track speed) {
        <option [value]="speed" [selected]="speed === t.speed()">
          {{ speed }}×
        </option>
      }
    </select>
  `,
  styles: `
    :host {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--space-2);
    }
    .buttons {
      display: flex;
      gap: var(--space-1);
    }
    button,
    select {
      min-inline-size: 2.75rem;
      min-block-size: 2.75rem;
      border: 1px solid var(--color-border-default);
      border-radius: var(--radius-md);
      background: var(--color-bg-raised);
      color: var(--color-text-default);
      font: inherit;
      font-size: var(--font-size-200);
      cursor: pointer;
    }
    button {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: var(--space-1);
      padding-inline: var(--space-2);
    }
    button:disabled {
      opacity: 0.4;
      cursor: not-allowed;
    }
    svg {
      inline-size: 1.1rem;
      block-size: 1.1rem;
      fill: none;
      stroke: currentcolor;
      stroke-width: 2;
      stroke-linecap: round;
      stroke-linejoin: round;
    }
    .icon svg:dir(rtl) {
      transform: scaleX(-1);
    }
    .solid {
      fill: currentcolor;
      stroke: none;
    }
    .play {
      min-inline-size: 5.5rem;
    }
    .scrub {
      flex: 1 1 7rem;
      min-inline-size: 0;
      min-block-size: 2.75rem;
      accent-color: var(--color-accent-default);
    }
  `,
})
export class StepControls {
  readonly timeline = input.required<StepTimeline>();
  protected readonly speeds = SPEEDS;

  protected scrub(event: Event): void {
    const timeline = this.timeline();
    timeline.pause();
    timeline.seek(Number((event.target as HTMLInputElement).value));
  }

  protected setSpeed(event: Event): void {
    this.timeline().setSpeed(Number((event.target as HTMLSelectElement).value));
  }
}
