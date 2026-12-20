import { ChangeDetectionStrategy, Component } from '@angular/core';

/**
 * The site's own mark (not the venue's logo, which stays out of the public
 * repo): a sun setting behind a palm, over the sea line. The owner can set
 * their logo instead (content.logoUrl).
 */
@Component({
  selector: 'gs-park-mark',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host {
      display: inline-flex;
      inline-size: 2.4rem;
      block-size: 2.4rem;
      flex: none;
    }
    svg {
      inline-size: 100%;
      block-size: 100%;
    }
  `,
  template: `
    <svg viewBox="0 0 48 48" aria-hidden="true" focusable="false">
      <circle cx="24" cy="24" r="23" fill="var(--sky-0, #2b1d3a)" />
      <circle cx="28" cy="27" r="11" fill="var(--glow, #ffd27a)" />
      <rect
        x="4"
        y="31"
        width="40"
        height="3"
        rx="1.5"
        fill="var(--accent, #b4460f)"
      />
      <path
        d="M17 40c0-7 1-12 3-17h2c-1.6 5-2.4 10-2.2 17Z M21 23c-3-3-8-3-11 0 3-1 7-1 11 1Zm0 0c2-4 7-5 11-3-3 0-7 1-10 3Zm0 0c-1-4-5-6-9-5 3 1 6 3 8 5Zm1 0c3-2 8-1 10 2-3-1-6-1-9-1Z"
        fill="#1a0f1f"
      />
    </svg>
  `,
})
export class ParkMark {}
