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
  CONCRETE_TESTS,
  testsForItem,
} from '@ah/products/gabes/domain';
import { tutorialsForItem } from '@ah/products/gabes/domain/howto';
import { AhBadge, AhButton, AhFoldSection } from '@ah/ui';
import { map } from 'rxjs';
import { BuildI18n } from '../build-i18n';
import { BuildStore } from '../build-store';
import { BuildPhotos } from '../shared/build-photos';
import { VideoCard } from '../shared/video-card';
import { ItemEditor } from './item-editor';
import { MaterialPic } from './material-pic';

/** One library item: how to recognise it, its specs, guides and stock. */
@Component({
  selector: 'ga-item-screen',
  imports: [
    AhFoldSection,
    AhBadge,
    AhButton,
    BuildPhotos,
    ItemEditor,
    MaterialPic,
    RouterLink,
    VideoCard,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './item-screen.html',
  styles: `
    .hero {
      display: grid;
      gap: var(--space-3);
      align-items: center;
      margin-block: var(--space-3);
    }
    .hero ga-material-pic {
      max-inline-size: 22rem;
    }
    @media (min-width: 40rem) {
      .hero {
        grid-template-columns: 16rem minmax(0, 1fr);
      }
    }
    .video-list {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(15rem, 1fr));
      gap: var(--space-3);
      margin: 0;
      padding: 0;
      list-style: none;
    }
  `,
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
  protected readonly videos = computed(() => tutorialsForItem(this.id()));
  protected readonly item = computed(
    () => this.store.state().items.get(this.id()) ?? null,
  );
  protected readonly specs = computed(() => {
    const item = this.item();
    return item ? SPEC_KEYS.filter((k) => item.specs[k]) : [];
  });
  /** Site tests for it: the concrete ones, and timber's moisture. */
  protected readonly tests = computed(() => {
    const it = this.item();
    if (!it) return [];
    const linked = testsForItem(it.id);
    if (it.category === 'concrete') {
      return CONCRETE_TESTS.filter((t) => t.id !== 'test-timber-moisture');
    }
    if (it.category === 'timber') {
      return CONCRETE_TESTS.filter((t) => t.id === 'test-timber-moisture');
    }
    return linked;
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
