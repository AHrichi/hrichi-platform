import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';

/** Icons that point along the line, so turn round right to left. */
const ARROWS = new Set(['back', 'prev', 'next', 'jump-back']);

export type ReaderIconName =
  | 'back'
  | 'aloud'
  | 'stop'
  | 'search'
  | 'contents'
  | 'settings'
  | 'more'
  | 'bookmark'
  | 'bookmarked'
  | 'pages'
  | 'notes'
  | 'explain'
  | 'prev'
  | 'next'
  | 'jump-back'
  | 'timer'
  | 'close'
  | 'fullscreen'
  | 'external'
  | 'restart';

/**
 * The line icons of the reader and of the views that fill the screen like
 * it, drawn in the text colour. Always decorative: the
 * button around one carries its name.
 */
@Component({
  selector: 'st-reader-icon',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg
      [class.flip]="flips()"
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
    >
      @switch (name()) {
        @case ('back') {
          <path d="M20 12H5M11 5l-7 7 7 7" />
        }
        @case ('aloud') {
          <path d="M4 9v6h4l5 4V5L8 9H4z" />
          <path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" />
        }
        @case ('stop') {
          <rect x="6" y="6" width="12" height="12" rx="1.5" />
        }
        @case ('search') {
          <circle cx="10.5" cy="10.5" r="6.5" />
          <path d="M15.5 15.5 21 21" />
        }
        @case ('contents') {
          <path d="M8 6h13M8 12h13M8 18h13" />
          <path d="M3.5 6h.01M3.5 12h.01M3.5 18h.01" />
        }
        @case ('settings') {
          <circle cx="12" cy="12" r="3" />
          <path
            d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.6 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.6-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"
          />
        }
        @case ('more') {
          <path d="M12 5h.01M12 12h.01M12 19h.01" stroke-width="3" />
        }
        @case ('bookmark') {
          <path d="M6 3h12v18l-6-4-6 4z" />
        }
        @case ('bookmarked') {
          <path d="M6 3h12v18l-6-4-6 4z" fill="currentColor" />
        }
        @case ('pages') {
          <rect x="3" y="3" width="7" height="9" rx="1" />
          <rect x="14" y="3" width="7" height="9" rx="1" />
          <rect x="3" y="15" width="7" height="6" rx="1" />
          <rect x="14" y="15" width="7" height="6" rx="1" />
        }
        @case ('notes') {
          <path d="M4 20h4L19 9l-4-4L4 16v4z" />
          <path d="M13.5 6.5l4 4" />
        }
        @case ('explain') {
          <path d="M9 18h6M10 21h4" />
          <path
            d="M12 3a6.5 6.5 0 0 0-4 11.6c.7.6 1 1.2 1 2.4h6c0-1.2.3-1.8 1-2.4A6.5 6.5 0 0 0 12 3z"
          />
        }
        @case ('prev') {
          <path d="M15 5l-7 7 7 7" />
        }
        @case ('next') {
          <path d="M9 5l7 7-7 7" />
        }
        @case ('jump-back') {
          <path d="M9 14 4 9l5-5" />
          <path d="M4 9h10a6 6 0 0 1 0 12h-3" />
        }
        @case ('timer') {
          <circle cx="12" cy="13" r="8" />
          <path d="M12 9v4l2.5 2.5M9.5 2h5" />
        }
        @case ('close') {
          <path d="M6 6l12 12M18 6 6 18" />
        }
        @case ('fullscreen') {
          <path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" />
        }
        @case ('external') {
          <path d="M14 4h6v6M20 4l-9 9" />
          <path d="M18 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4" />
        }
        @case ('restart') {
          <path d="M4 4v5h5" />
          <path d="M4.6 9A8 8 0 1 1 4 13" />
        }
      }
    </svg>
  `,
  styles: `
    :host {
      display: inline-flex;
      flex: none;
      inline-size: 1.5rem;
      block-size: 1.5rem;
    }

    svg {
      inline-size: 100%;
      block-size: 100%;
    }

    // Arrows point the way the reading goes.
    :host-context([dir='rtl']) .flip {
      scale: -1 1;
    }
  `,
})
export class ReaderIcon {
  readonly name = input.required<ReaderIconName>();
  protected readonly flips = computed(() => ARROWS.has(this.name()));
}
