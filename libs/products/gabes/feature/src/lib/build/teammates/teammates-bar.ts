import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  type Nudge,
  NUDGE_ANSWERS,
  type NudgeAnswer,
} from '@ah/products/gabes/domain';
import { AhButton } from '@ah/ui';
import { isolate } from '../../i18n/isolate';
import { PlaceSharing } from './place-sharing';
import { type Said, TeammatesI18n } from './teammates-i18n';
import { TeammatesStore } from './teammates-store';

/**
 * Over every page (ADR-0066): a nudge waiting for an answer, answered in one
 * tap where the person is; and, while they share their place, a line that
 * says so, with Stop. Nobody shares it without seeing that they do.
 */
@Component({
  selector: 'ga-teammates-bar',
  imports: [AhButton, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './teammates-bar.html',
  styleUrl: './teammates-bar.scss',
})
export class TeammatesBar {
  protected readonly i18n = inject(TeammatesI18n);
  protected readonly store = inject(TeammatesStore);
  protected readonly sharing = inject(PlaceSharing);
  /** On the Teammates page, which says itself what is shared. */
  readonly onPage = input(false);

  protected readonly answers = NUDGE_ANSWERS;
  protected readonly first = computed(() => this.store.waiting()[0] ?? null);
  protected readonly says = computed((): Said => {
    const first = this.first();
    return first ? this.i18n.said(first) : { picture: '', text: '' };
  });
  protected readonly failed = signal(false);
  protected readonly name = computed(() =>
    isolate(this.first()?.fromName ?? ''),
  );
  /** Who it is from, and whether it was to everyone. */
  protected readonly from = computed(() => {
    const t = this.i18n.t().bar;
    return this.first()?.round ? t.saysAll(this.name()) : t.says(this.name());
  });
  protected readonly until = computed(() => {
    const at = this.sharing.until();
    return at ? this.i18n.build.app.time(at) : '';
  });

  constructor() {
    this.store.keep();
    this.sharing.keep();
  }

  protected async answer(nudge: Nudge, answer: NudgeAnswer): Promise<void> {
    this.failed.set(false);
    this.failed.set(!(await this.store.answer(nudge, answer)));
  }

  /** "Where are you?" answered by the map: for an hour, then it ends. */
  protected async share(nudge: Nudge): Promise<void> {
    if (await this.sharing.start(1)) await this.answer(nudge, 'ok');
  }
}
