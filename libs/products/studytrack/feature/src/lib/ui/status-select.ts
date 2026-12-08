import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
} from '@angular/core';
import type { Material, MaterialStatus } from '@ah/products/studytrack/domain';
import { StudyActions } from '../state/study-actions';
import { StudyStore } from '../state/study-store';

/** A material's status: to start, in progress or done. */
@Component({
  selector: 'st-status-select',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <select
      [attr.aria-label]="'Status of ' + material().title"
      (change)="set($event)"
    >
      <option value="" [selected]="!status()">To start</option>
      <option value="doing" [selected]="status() === 'doing'">
        In progress
      </option>
      <option value="done" [selected]="status() === 'done'">Done</option>
    </select>
  `,
  styles: `
    select {
      min-block-size: var(--control-height-md);
      padding-inline: var(--space-2);
      border: var(--border-width-hairline) solid var(--color-border-control);
      border-radius: var(--radius-md);
      background: var(--color-bg-canvas);
      color: var(--color-text-default);
      font: inherit;
      font-size: var(--font-size-200);
    }
  `,
})
export class StatusSelect {
  private readonly store = inject(StudyStore);
  private readonly actions = inject(StudyActions);
  readonly material = input.required<Pick<Material, 'id' | 'title'>>();
  protected readonly status = computed(
    () => this.store.state().res[this.material().id] ?? '',
  );

  protected set(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    this.actions.setMaterial(
      this.material().id,
      value === 'doing' || value === 'done' ? (value as MaterialStatus) : '',
    );
  }
}
