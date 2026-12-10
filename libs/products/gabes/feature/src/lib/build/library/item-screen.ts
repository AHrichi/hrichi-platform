import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  guideById,
  levelAt,
  SPEC_KEYS,
  totalOf,
} from '@ah/products/gabes/domain';
import { AhBadge, AhButton } from '@ah/ui';
import { map } from 'rxjs';
import { BuildI18n } from '../build-i18n';
import { BuildStore } from '../build-store';
import { BuildPhotos } from '../shared/build-photos';
import { ItemEditor } from './item-editor';

/** One library item: how to recognise it, its specs, guides and stock. */
@Component({
  selector: 'ga-item-screen',
  imports: [AhBadge, AhButton, BuildPhotos, ItemEditor, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './item-screen.html',
  styleUrl: '../build.scss',
})
export class ItemScreen {
  protected readonly i18n = inject(BuildI18n);
  protected readonly store = inject(BuildStore);
  private readonly id = toSignal(
    inject(ActivatedRoute).paramMap.pipe(map((p) => p.get('id') ?? '')),
    { initialValue: '' },
  );

  protected readonly editing = signal(false);
  protected readonly item = computed(
    () => this.store.state().items.get(this.id()) ?? null,
  );
  protected readonly specs = computed(() => {
    const item = this.item();
    return item ? SPEC_KEYS.filter((k) => item.specs[k]) : [];
  });
  protected readonly guides = computed(() =>
    (this.item()?.guideIds ?? []).flatMap((id) => {
      const g = guideById(id);
      return g ? [g] : [];
    }),
  );
  protected readonly byStore = computed(() => {
    const item = this.item();
    if (!item) return [];
    return this.store
      .stores()
      .map((s) => ({
        store: s,
        quantity: levelAt(this.store.levels(), item.id, s.id),
      }))
      .filter((r) => r.quantity !== 0);
  });
  protected readonly total = computed(() => {
    const item = this.item();
    return item ? totalOf(this.store.levels(), item.id) : 0;
  });

  protected async setArchived(archived: boolean): Promise<void> {
    const item = this.item();
    if (item) await this.store.record('item.saved', { ...item, archived });
  }
}
