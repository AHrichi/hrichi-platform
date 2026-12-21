import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export type IconName =
  | 'whatsapp'
  | 'phone'
  | 'menu'
  | 'close'
  | 'pin'
  | 'instagram'
  | 'facebook'
  | 'tiktok'
  | 'clock'
  | 'ticket'
  | 'calendar'
  | 'users'
  | 'mail'
  | 'check'
  | 'back'
  | 'play';

const PATHS: Readonly<Record<IconName, string>> = {
  whatsapp:
    'M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.3-.4.8-1.4.1-.2 0-.3 0-.4l-.8-1.9c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5 0 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.2-.2-.4-.3Z',
  phone:
    'M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.2 11.4 11.4 0 0 0 3.6.6 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.2.2 2.4.6 3.6a1 1 0 0 1-.3 1l-2.2 2.2Z',
  menu: 'M3 6h18M3 12h18M3 18h18',
  close: 'M6 6l12 12M18 6 6 18',
  play: 'M8 5.5v13l10.5-6.5z',
  pin: 'M12 22s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12Zm0-9a3 3 0 1 1 0-6 3 3 0 0 1 0 6Z',
  instagram:
    'M7 2h10a5 5 0 0 1 5 5v10a5 5 0 0 1-5 5H7a5 5 0 0 1-5-5V7a5 5 0 0 1 5-5Zm5 5a5 5 0 1 0 0 10 5 5 0 0 0 0-10Zm6-1.5a1.2 1.2 0 1 0 0 2.4 1.2 1.2 0 0 0 0-2.4Z',
  facebook:
    'M14 8V6.5c0-.8.2-1.5 1.5-1.5H17V2h-2.5C11.6 2 11 3.8 11 6.3V8H9v3h2v11h3V11h2.5l.5-3h-3Z',
  tiktok:
    'M16.5 2c.3 2.2 1.6 3.6 3.9 3.8v3a7 7 0 0 1-3.8-1.2v6.8a6 6 0 1 1-6-6h.6v3.1a3 3 0 1 0 2.4 2.9V2h2.9Z',
  clock: 'M12 22a10 10 0 1 1 0-20 10 10 0 0 1 0 20Zm0-15v5l3.5 2',
  ticket:
    'M3 7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2a2 2 0 0 0 0-4V7Zm11-2v12',
  calendar: 'M4 6h16v15H4zM4 10h16M8 3v5M16 3v5',
  users:
    'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 10a7 7 0 0 1 14 0M17 11a3 3 0 1 0 0-6M22 21a6 6 0 0 0-4-5.6',
  mail: 'M3 5h18v14H3zM3 6l9 7 9-7',
  check: 'M4 12.5 9.5 18 20 7',
  back: 'M15 5l-7 7 7 7',
};

/** Filled shapes; the rest are drawn as lines. */
const FILLED = new Set<IconName>([
  'whatsapp',
  'phone',
  'pin',
  'instagram',
  'facebook',
  'tiktok',
]);

@Component({
  selector: 'gs-icon',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host {
      display: inline-flex;
      inline-size: 1.25em;
      block-size: 1.25em;
      flex: none;
    }
    svg {
      inline-size: 100%;
      block-size: 100%;
    }
    :host-context([dir='rtl']) .flip {
      transform: scaleX(-1);
    }
  `,
  template: `
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
      [class.flip]="name() === 'back'"
    >
      @if (filled()) {
        <path [attr.d]="d()" fill="currentColor" fill-rule="evenodd" />
      } @else {
        <path
          [attr.d]="d()"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
      }
    </svg>
  `,
})
export class Icon {
  readonly name = input.required<IconName>();
  protected d = () => PATHS[this.name()];
  protected filled = () => FILLED.has(this.name());
}
