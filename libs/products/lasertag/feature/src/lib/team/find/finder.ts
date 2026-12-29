import { Injectable, signal } from '@angular/core';

/** Whether "What do you want to do?" is open: the tabs and Today open it. */
@Injectable({ providedIn: 'root' })
export class Finder {
  readonly open = signal(false);
}
