import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  type ElementRef,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { PreferencesStore, type ThemePreference } from '@ah/shared/state';
import { AhSegmentedControl } from '@ah/ui';
import { GabesI18n } from '../i18n/gabes-i18n';
import { GABES_LOOKS, GabesLookService } from './gabes-look';

/**
 * The theme: light, dark or the phone's choice, and a colour style. Each
 * style's swatch is drawn in that style, so it shows what it gives.
 */
@Component({
  selector: 'ga-theme-picker',
  imports: [AhSegmentedControl, NgTemplateOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(keydown.escape)': 'close()' },
  template: `
    @let a = i18n.t().app;
    @if (laidOpen()) {
      <ng-container [ngTemplateOutlet]="choices" />
    } @else {
      <button
        #toggle
        type="button"
        class="toggle"
        [attr.aria-expanded]="open()"
        aria-controls="ga-theme"
        [attr.aria-label]="a.theme"
        [title]="a.theme"
        (click)="toggleOpen()"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path
            d="M12 3a9 9 0 1 0 0 18c1 0 1.5-.8 1.2-1.7-.4-1 .3-2.3 1.6-2.3H17a4 4 0 0 0 4-4c0-5.5-4-10-9-10zM7.5 12a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM10.5 8a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM15 8.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z"
          />
        </svg>
      </button>
    }
    @if (open()) {
      <div class="scrim" aria-hidden="true" (click)="close()"></div>
      <div
        id="ga-theme"
        class="panel"
        role="dialog"
        [attr.aria-label]="a.theme"
        [style.inset-block-start.px]="top()"
      >
        <ng-container [ngTemplateOutlet]="choices" />
      </div>
    }
    <ng-template #choices>
      <ah-segmented-control
        [label]="a.mode"
        [options]="modes()"
        [value]="prefs.theme()"
        (valueChange)="prefs.setTheme($event)"
      />
      <p class="label" id="ga-look-label">{{ a.colours }}</p>
      <div class="looks" role="radiogroup" aria-labelledby="ga-look-label">
        @for (l of looks; track l) {
          <button
            type="button"
            role="radio"
            class="look"
            [attr.aria-checked]="lookService.look() === l"
            (click)="lookService.set(l)"
          >
            <span class="swatch" [attr.data-look]="l" aria-hidden="true">
              <span></span>
            </span>
            <span>{{ a.looks[l] }}</span>
          </button>
        }
      </div>
    </ng-template>
  `,
  styles: `
    :host {
      position: relative;
    }

    .toggle {
      display: grid;
      place-items: center;
      inline-size: 2.75rem;
      block-size: 2.75rem;
      border: 1px solid var(--color-border-control);
      border-radius: var(--radius-md);
      background: var(--color-bg-raised);
      color: var(--color-text-default);
      cursor: pointer;

      svg {
        inline-size: 1.25rem;
        block-size: 1.25rem;
        fill: none;
        stroke: currentcolor;
        stroke-width: 1.6;
        stroke-linejoin: round;
      }
    }

    .scrim {
      position: fixed;
      inset: 0;
      z-index: 40;
    }

    /* Pinned to the screen, under the button, so it never spills off a phone. */
    .panel {
      position: fixed;
      inset-inline: var(--space-3);
      z-index: 41;
      display: grid;
      gap: var(--space-3);
      max-inline-size: 20rem;
      margin-inline-start: auto;
      padding: var(--space-4);
      border: 1px solid var(--color-border-default);
      border-radius: var(--radius-md);
      background: var(--color-bg-raised);
      color: var(--color-text-default);
      box-shadow: var(--shadow-overlay);
    }

    .label {
      margin: 0;
      font-weight: var(--font-weight-semibold);
    }

    .looks {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: var(--space-2);
    }

    .look {
      display: flex;
      gap: var(--space-2);
      align-items: center;
      min-block-size: 2.75rem;
      padding: var(--space-1) var(--space-2);
      border: 1px solid var(--color-border-default);
      border-radius: var(--radius-md);
      background: none;
      color: inherit;
      font: inherit;
      text-align: start;
      cursor: pointer;

      &[aria-checked='true'] {
        border-color: var(--color-accent-default);
        box-shadow: 0 0 0 1px var(--color-accent-default);
      }
    }

    .swatch {
      display: grid;
      place-items: center;
      flex: none;
      inline-size: 1.75rem;
      block-size: 1.75rem;
      border: 1px solid var(--color-border-strong);
      border-radius: 50%;
      background: var(--color-bg-canvas);

      span {
        inline-size: 0.9rem;
        block-size: 0.9rem;
        border-radius: 50%;
        background: var(--color-accent-solid);
      }
    }
  `,
})
export class ThemePicker {
  /** Shows the choices in place, with no button: in the phone's Menu. */
  readonly laidOpen = input(false);
  protected readonly i18n = inject(GabesI18n);
  protected readonly prefs = inject(PreferencesStore);
  protected readonly lookService = inject(GabesLookService);
  protected readonly looks = GABES_LOOKS;
  protected readonly open = signal(false);
  private readonly toggle = viewChild<ElementRef<HTMLButtonElement>>('toggle');

  protected readonly modes = computed(() => {
    const m = this.i18n.t().app.modes;
    return (['system', 'light', 'dark'] as const).map((value) => ({
      value: value as ThemePreference,
      label: m[value],
    }));
  });

  /** Where the panel starts: just under the button. */
  protected readonly top = signal(0);

  protected toggleOpen(): void {
    const b = this.toggle()?.nativeElement.getBoundingClientRect();
    if (b) this.top.set(Math.round(b.bottom + 8));
    this.open.set(!this.open());
  }

  protected close(): void {
    if (!this.open()) return;
    this.open.set(false);
    this.toggle()?.nativeElement.focus();
  }
}
