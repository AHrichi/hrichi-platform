import { Injectable, signal } from '@angular/core';

/**
 * A running drive covers the page: what it covers must not take the focus
 * or be read out, so the frame around it goes quiet.
 */
@Injectable({ providedIn: 'root' })
export class WholeScreen {
  readonly on = signal(false);
}
