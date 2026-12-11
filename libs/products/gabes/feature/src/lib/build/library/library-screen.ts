import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import {
  decimalText,
  type FinderAnswers,
  finderMatches,
  ITEM_SHAPES,
  MATERIAL_CATEGORIES,
  NO_ANSWERS,
  searchLibrary,
  shapesAmong,
  totalOf,
} from '@ah/products/gabes/domain';
import { AhBadge, AhButton } from '@ah/ui';
import { BuildI18n } from '../build-i18n';
import { BuildStore } from '../build-store';
import { ItemEditor } from './item-editor';

/**
 * The library (ADR-0037): search any language, or answer a few questions
 * about the thing in your hand. The owner identifies items here instead of
 * by photo recognition.
 */
@Component({
  selector: 'ga-library-screen',
  imports: [AhBadge, AhButton, ItemEditor, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './library-screen.html',
  styleUrl: '../build.scss',
})
export class LibraryScreen {
  protected readonly i18n = inject(BuildI18n);
  protected readonly store = inject(BuildStore);
  private readonly router = inject(Router);

  protected readonly categories = MATERIAL_CATEGORIES;
  protected readonly query = signal('');
  protected readonly finding = signal(false);
  protected readonly answers = signal<FinderAnswers>(NO_ANSWERS);
  protected readonly adding = signal(false);
  protected readonly diameterText = signal('');

  /** Shapes left among the items the other answers allow. */
  protected readonly shapes = computed(() => {
    const among = finderMatches(this.store.items(), {
      ...this.answers(),
      shape: null,
    });
    const present = new Set(shapesAmong(among));
    return ITEM_SHAPES.filter((s) => present.has(s));
  });

  protected readonly results = computed(() =>
    finderMatches(
      searchLibrary(this.store.items(), this.query()),
      this.answers(),
    ),
  );

  protected value(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  protected answer(change: Partial<FinderAnswers>): void {
    this.answers.update((a) => ({ ...a, ...change }));
  }

  protected setDiameter(text: string): void {
    this.diameterText.set(text);
    const n = Number(decimalText(text));
    this.answer({
      diameterMm: text.trim() && Number.isFinite(n) && n > 0 ? n : null,
    });
  }

  protected setThreaded(text: string): void {
    this.answer({
      threaded: text === 'yes' ? true : text === 'no' ? false : null,
    });
  }

  protected clear(): void {
    this.answers.set(NO_ANSWERS);
    this.diameterText.set('');
    this.query.set('');
  }

  protected stock(id: string): number {
    return totalOf(this.store.levels(), id);
  }

  protected added(id: string | null): void {
    this.adding.set(false);
    if (id) void this.router.navigate(['/build/library', id]);
  }
}
