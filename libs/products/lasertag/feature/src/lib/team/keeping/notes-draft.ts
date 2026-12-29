import { Injectable, signal } from '@angular/core';

/** Notes being typed, and what they were typed over. */
export interface Draft {
  readonly by: string;
  /** The saved notes it started from: a newer one is not overwritten. */
  readonly rev: number;
  readonly text: string;
}

/**
 * Keeps half-written notes while someone looks at another page. In memory
 * only: they are private, and the device may be shared.
 */
@Injectable({ providedIn: 'root' })
export class NotesDraft {
  readonly kept = signal<Draft | null>(null);
}
