import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
} from '@angular/core';
import type { Rule } from '@ah/products/code-route/domain';
import { RouteI18n } from '../i18n/route-i18n';
import { drawingUrl } from './drawing';
import { SignPicture } from './sign-picture';

/** One thing to know, in the exam's Arabic, and whether it is known. */
@Component({
  selector: 'cr-rule-card',
  imports: [SignPicture],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './rule-card.html',
  styleUrl: './rule-card.scss',
  host: { '[attr.data-tone]': 'rule().tone ?? null' },
})
export class RuleCard {
  protected readonly i18n = inject(RouteI18n);
  readonly rule = input.required<Rule>();
  readonly known = input(false);
  readonly knownChange = output<boolean>();

  protected readonly drawing = computed(() => {
    const { drawing } = this.rule();
    return drawing ? drawingUrl(drawing) : null;
  });

  protected toggle(event: Event): void {
    this.knownChange.emit((event.target as HTMLInputElement).checked);
  }
}
