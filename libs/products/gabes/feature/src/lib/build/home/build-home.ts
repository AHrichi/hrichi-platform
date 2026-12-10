import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  ELEMENT_STAGES,
  palmUsable,
  progress,
} from '@ah/products/gabes/domain';
import { AhButton } from '@ah/ui';
import { BuildI18n } from '../build-i18n';
import { BuildStore } from '../build-store';

/**
 * The build's overview: is this phone ready to work with no signal, what
 * is waiting to be sent, what needs attention, and the way into each part.
 */
@Component({
  selector: 'ga-build-home',
  imports: [AhButton, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './build-home.html',
  styleUrls: ['../build.scss', './build-home.scss'],
})
export class BuildHome {
  protected readonly i18n = inject(BuildI18n);
  protected readonly store = inject(BuildStore);
  protected readonly stages = ELEMENT_STAGES;

  protected readonly installed = signal(
    typeof navigator !== 'undefined' && !!navigator.serviceWorker?.controller,
  );
  protected readonly persisted = signal<boolean | null>(null);
  protected readonly syncText = signal('');

  protected readonly progress = computed(() => progress(this.store.elements()));
  protected readonly total = computed(() => this.store.elements().length);
  protected readonly palmsClosed = computed(
    () =>
      [...this.store.palmStates().values()].filter((s) => !palmUsable(s))
        .length,
  );

  protected readonly sections = [
    'library',
    'stock',
    'elements',
    'palms',
    'calc',
    'measure',
    'weather',
    'safety',
  ] as const;

  constructor() {
    void navigator.storage?.persisted?.().then((p) => this.persisted.set(p));
  }

  protected async keep(): Promise<void> {
    const granted = (await navigator.storage?.persist?.()) ?? false;
    this.persisted.set(granted);
  }

  protected async syncNow(): Promise<void> {
    const t = this.i18n.t().home;
    const r = await this.store.syncNow();
    if (!r) return;
    this.syncText.set(
      r.stoppedBy === 'offline'
        ? t.syncOffline
        : r.stoppedBy === 'auth'
          ? t.syncAuth
          : r.stoppedBy === 'server'
            ? t.syncServer
            : t.synced(
                this.i18n.n(r.sent + r.photosSent, 0),
                this.i18n.n(r.received, 0),
              ),
    );
  }

  protected share(stage: (typeof ELEMENT_STAGES)[number]): number {
    const total = this.total();
    return total === 0 ? 0 : (this.progress()[stage] / total) * 100;
  }
}
