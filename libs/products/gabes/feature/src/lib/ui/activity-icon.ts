import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { ActivityKind } from '@ah/products/gabes/domain';

/**
 * A small line icon per kind of activity, drawn for this app. Decorative:
 * the activity's name is always written beside it.
 */
@Component({
  selector: 'ga-activity-icon',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      @switch (kind()) {
        @case ('zipline') {
          <path d="M2 5 L22 13" />
          <path d="M11 8.6 v3.4" />
          <circle cx="11" cy="14" r="1.6" />
          <path d="M11 15.6 v3 M9 21 l2-2.4 2 2.4" />
        }
        @case ('climbing') {
          <rect x="5" y="2.5" width="14" height="19" rx="1.5" />
          <circle cx="9" cy="7" r="1.2" class="solid" />
          <circle cx="15" cy="9.5" r="1.2" class="solid" />
          <circle cx="10" cy="13" r="1.2" class="solid" />
          <circle cx="14.5" cy="17" r="1.2" class="solid" />
        }
        @case ('archery') {
          <circle cx="12" cy="12" r="9" />
          <circle cx="12" cy="12" r="5" />
          <circle cx="12" cy="12" r="1.3" class="solid" />
          <path d="M12 12 L21 3 M18 3 h3 v3" />
        }
        @case ('mini-golf') {
          <path d="M14 21 V3 l6 3-6 3" />
          <ellipse cx="14" cy="21" rx="5" ry="1.3" />
          <circle cx="6" cy="19" r="1.8" class="solid" />
        }
        @case ('cinema') {
          <rect x="3" y="8" width="18" height="13" rx="1.5" />
          <path d="M3 8 L20 3.5 M7.5 6.8 L9.5 4.6 M12.5 5.5 L14.5 3.3" />
          <path d="M10 12 v6 l5-3z" class="solid" />
        }
      }
    </svg>
  `,
  styles: `
    :host {
      display: inline-flex;
      flex: none;
      inline-size: var(--space-6);
      block-size: var(--space-6);
      color: var(--color-accent-default);
    }

    svg {
      inline-size: 100%;
      block-size: 100%;
      fill: none;
      stroke: currentcolor;
      stroke-linecap: round;
      stroke-linejoin: round;
      stroke-width: 1.6;
    }

    .solid {
      fill: currentcolor;
      stroke: none;
    }
  `,
})
export class ActivityIcon {
  readonly kind = input.required<ActivityKind>();
}
