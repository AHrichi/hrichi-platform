import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  billOfMaterials,
  type CourseElement,
  ELEMENT_KINDS,
  ELEMENT_STAGES,
  type ElementDraft,
  elementDraftOf,
  elementFromDraft,
  type ElementProblem,
  elementProblems,
  type ElementStage,
  handoverBlockers,
  nextStage,
  palmUsable,
} from '@ah/products/gabes/domain';
import { AhBadge, AhButton, type BadgeVariant } from '@ah/ui';
import { BuildI18n } from '../build-i18n';
import { BuildStore } from '../build-store';
import { BuildPhotos } from '../shared/build-photos';

const TONE: Record<ElementStage, BadgeVariant> = {
  planned: 'neutral',
  building: 'warning',
  built: 'info',
  checked: 'success',
  'handed-over': 'success',
};

/**
 * Course elements (ADR-0037): each from plan to handover, with the
 * materials planned and used, and the palms it hangs on. An element on a
 * palm that isn't signed off can't be handed over.
 */
@Component({
  selector: 'ga-elements-screen',
  imports: [AhBadge, AhButton, BuildPhotos, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './elements-screen.html',
  styleUrl: '../build.scss',
})
export class ElementsScreen {
  protected readonly i18n = inject(BuildI18n);
  protected readonly store = inject(BuildStore);
  protected readonly kinds = ELEMENT_KINDS;
  protected readonly stages = ELEMENT_STAGES;

  protected readonly draft = signal<ElementDraft | null>(null);
  protected readonly photoIds = signal<readonly string[]>([]);
  protected readonly problems = signal<readonly ElementProblem[]>([]);
  protected readonly message = signal('');

  protected readonly liveItems = computed(() =>
    this.store.items().filter((i) => !i.archived),
  );

  protected value(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  protected tone(stage: ElementStage): BadgeVariant {
    return TONE[stage];
  }

  protected bill(e: CourseElement) {
    return billOfMaterials(e, this.store.state().movements);
  }

  protected blockers(e: CourseElement) {
    return handoverBlockers(e, this.store.palmStates(), this.bill(e));
  }

  protected next(e: CourseElement): ElementStage | null {
    return nextStage(e.stage);
  }

  protected palmCode(id: string): string {
    return this.store.state().palms.get(id)?.code ?? '?';
  }

  protected palmOk(id: string): boolean {
    return palmUsable(this.store.palmStates().get(id) ?? 'not-verified');
  }

  protected itemName(id: string): string {
    const item = this.store.state().items.get(id);
    return item ? this.i18n.local(item.name) : id;
  }

  protected open(e: CourseElement | null): void {
    this.draft.set(elementDraftOf(e));
    this.photoIds.set(e?.photoIds ?? []);
    this.problems.set([]);
    this.message.set('');
  }

  protected patch(change: Partial<ElementDraft>): void {
    this.draft.update((d) => (d ? { ...d, ...change } : d));
  }

  protected togglePalm(id: string, on: boolean): void {
    this.draft.update((d) =>
      d
        ? {
            ...d,
            palmIds: on
              ? [...d.palmIds, id]
              : d.palmIds.filter((p) => p !== id),
          }
        : d,
    );
  }

  protected checked(event: Event): boolean {
    return (event.target as HTMLInputElement).checked;
  }

  protected setLine(
    i: number,
    change: { itemId?: string; quantity?: string },
  ): void {
    this.draft.update((d) =>
      d
        ? {
            ...d,
            plan: d.plan.map((l, k) => (k === i ? { ...l, ...change } : l)),
          }
        : d,
    );
  }

  protected addLine(): void {
    this.draft.update((d) =>
      d ? { ...d, plan: [...d.plan, { itemId: '', quantity: '' }] } : d,
    );
  }

  protected removeLine(i: number): void {
    this.draft.update((d) =>
      d ? { ...d, plan: d.plan.filter((_, k) => k !== i) } : d,
    );
  }

  protected async save(event: Event): Promise<void> {
    event.preventDefault();
    const d = this.draft();
    if (!d) return;
    const problems = elementProblems(d, this.store.elements());
    this.problems.set(problems);
    if (problems.length > 0) return;
    // The form has no map: keep where the plan put it.
    const at = d.id
      ? (this.store.state().elements.get(d.id)?.at ?? null)
      : null;
    await this.store.record(
      'element.saved',
      elementFromDraft(d, d.id ?? crypto.randomUUID(), this.photoIds(), at),
    );
    this.draft.set(null);
    this.message.set(this.i18n.t().common.saved);
  }

  protected async advance(e: CourseElement): Promise<void> {
    const stage = nextStage(e.stage);
    if (stage) await this.store.record('element.saved', { ...e, stage });
  }

  protected async handOver(e: CourseElement): Promise<void> {
    if (this.blockers(e).length > 0) return;
    await this.store.record('element.saved', { ...e, stage: 'handed-over' });
    await this.store.record('handover.done', {
      elementId: e.id,
      equipmentId: null,
      at: new Date().toISOString(),
    });
    this.message.set(this.i18n.t().elements.handedOver);
  }
}
