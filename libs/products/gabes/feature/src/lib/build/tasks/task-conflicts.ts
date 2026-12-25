import {
  ChangeDetectionStrategy,
  Component,
  inject,
  input,
  output,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  canAgree,
  type TaskConflict,
  type TaskConflictKind,
  type WorkTask,
} from '@ah/products/gabes/domain';
import { AhButton } from '@ah/ui';
import { BuildIcon, type BuildIconName } from '../shared/build-icon';
import { TasksI18n } from './tasks-i18n';

const ICON: Readonly<Record<TaskConflictKind, BuildIconName>> = {
  person: 'team',
  place: 'plan',
  tool: 'stock',
  order: 'log',
  weather: 'weather',
  material: 'stock',
  permit: 'safety',
  palm: 'palms',
  closed: 'lock',
};

/**
 * What is wrong with one task (ADR-0057), a line each: what it is, with
 * whom or what, and the way to put it right. On its card, in its form and
 * before its guide starts.
 */
@Component({
  selector: 'ga-task-conflicts',
  imports: [AhButton, BuildIcon, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './task-conflicts.html',
  styleUrl: './task-conflicts.scss',
})
export class TaskConflicts {
  protected readonly i18n = inject(TasksI18n);
  protected readonly icon = ICON;
  protected readonly canAgree = canAgree;

  readonly task = input.required<WorkTask>();
  readonly conflicts = input.required<readonly TaskConflict[]>();
  /** The owner may say a clash is fine, or have it checked again. */
  readonly decides = input(false);
  /** Leave out the ways to other pages: they would lose a form. */
  readonly stay = input(false);
  /** The clash the owner is fine with. */
  readonly agreed = output<TaskConflict>();
  /** The clash to check again. */
  readonly again = output<TaskConflict>();
}
