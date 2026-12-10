import {
  ChangeDetectionStrategy,
  Component,
  inject,
  input,
  output,
  signal,
  effect,
} from '@angular/core';
import {
  type ItemDraft,
  itemDraftOf,
  itemFromDraft,
  type ItemProblem,
  itemProblems,
  ITEM_SHAPES,
  type Lang,
  type LibraryItem,
  MATERIAL_CATEGORIES,
  NUMERIC_SPECS,
  SPEC_KEYS,
  type SpecKey,
  STOCK_UNITS,
} from '@ah/products/gabes/domain';
import { AhButton } from '@ah/ui';
import { BuildI18n } from '../build-i18n';
import { BuildStore } from '../build-store';
import { BuildPhotos } from '../shared/build-photos';

type TextField = 'description' | 'recognise' | 'use' | 'discard';

/** Adds an item to the library or changes one; saved as an event. */
@Component({
  selector: 'ga-item-editor',
  imports: [AhButton, BuildPhotos],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './item-editor.html',
  styleUrl: '../build.scss',
})
export class ItemEditor {
  protected readonly i18n = inject(BuildI18n);
  private readonly store = inject(BuildStore);

  readonly item = input<LibraryItem | null>(null);
  readonly done = output<string | null>();

  protected readonly categories = MATERIAL_CATEGORIES;
  protected readonly shapes = ITEM_SHAPES;
  protected readonly units = STOCK_UNITS;
  protected readonly specKeys = SPEC_KEYS;
  protected readonly langs: readonly Lang[] = ['ar', 'fr', 'en'];
  protected readonly texts: readonly TextField[] = [
    'description',
    'recognise',
    'use',
    'discard',
  ];
  protected readonly draft = signal<ItemDraft>(itemDraftOf(null));
  protected readonly problems = signal<readonly ItemProblem[]>([]);

  constructor() {
    effect(() => this.draft.set(itemDraftOf(this.item())));
  }

  protected value(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  protected checked(event: Event): boolean {
    return (event.target as HTMLInputElement).checked;
  }

  protected numeric(key: SpecKey): boolean {
    return NUMERIC_SPECS.has(key);
  }

  protected patch(change: Partial<ItemDraft>): void {
    this.draft.update((d) => ({ ...d, ...change }));
  }

  protected setName(lang: Lang, text: string): void {
    this.draft.update((d) => ({ ...d, name: { ...d.name, [lang]: text } }));
  }

  protected setText(field: TextField, text: string): void {
    const lang = this.i18n.lang();
    this.draft.update((d) => ({
      ...d,
      [field]: { ...d[field], [lang]: text },
    }));
  }

  protected setSpec(key: SpecKey, text: string): void {
    this.draft.update((d) => ({ ...d, specs: { ...d.specs, [key]: text } }));
  }

  protected addPhoto(id: string): void {
    this.draft.update((d) => ({ ...d, photoIds: [...d.photoIds, id] }));
  }

  protected problemText(p: ItemProblem): string {
    const t = this.i18n.t().library;
    return p === 'missing-name'
      ? t.missingName
      : p === 'bad-min-stock'
        ? t.badMin
        : t.badSpec(t.specs);
  }

  protected async save(event: Event): Promise<void> {
    event.preventDefault();
    const d = this.draft();
    const problems = itemProblems(d);
    this.problems.set(problems);
    if (problems.length > 0) return;
    const item = itemFromDraft(d, crypto.randomUUID());
    await this.store.record('item.saved', item);
    this.done.emit(item.id);
  }
}
