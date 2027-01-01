import { Injectable, signal } from '@angular/core';

/** What the skill form is open for: a skill by its number, or a new one. */
export type Editing = number | 'new';

/**
 * Opens the one form that adds, moves and brings back skills (ADR-0075),
 * from any view. The shell draws it.
 */
@Injectable({ providedIn: 'root' })
export class PlanEditor {
  readonly editing = signal<Editing | null>(null);

  add(): void {
    this.editing.set('new');
  }

  edit(skill: number): void {
    this.editing.set(skill);
  }

  close(): void {
    this.editing.set(null);
  }
}
