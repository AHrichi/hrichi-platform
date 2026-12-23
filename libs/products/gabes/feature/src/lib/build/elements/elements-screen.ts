import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  type ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  billOfMaterials,
  type CourseElement,
  deleteElement,
  ELEMENT_KINDS,
  SITE_KINDS,
  ELEMENT_STAGES,
  type ElementDraft,
  elementDraftOf,
  elementFromDraft,
  type ElementProblem,
  elementProblems,
  type ElementStage,
  concreteReady,
  handoverBlockers,
  nextStage,
  palmUsable,
} from '@ah/products/gabes/domain';
import { AhBadge, AhButton, type BadgeVariant } from '@ah/ui';
import { BuildI18n } from '../build-i18n';
import { BuildStore } from '../build-store';
import { InspectionPanel } from './inspection-panel';
import { UpkeepPanel } from './upkeep-panel';
import { AttachPanel } from './attach-panel';
import { BuildPhotos } from '../shared/build-photos';
import { KindIcon } from '../shared/kind-icon';
import { PageLead } from '../help/page-lead';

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
  imports: [
    PageLead,
    AhBadge,
    AhButton,
    BuildPhotos,
    KindIcon,
    RouterLink,
    InspectionPanel,
    UpkeepPanel,
    AttachPanel,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './elements-screen.html',
  styleUrls: ['../build.scss', './elements-screen.scss'],
})
export class ElementsScreen {
  protected readonly i18n = inject(BuildI18n);
  protected readonly store = inject(BuildStore);
  protected readonly kinds = ELEMENT_KINDS;

  /** A gate, a toilet or the fence: not a game, never handed over. */
  protected isSite(e: CourseElement): boolean {
    return SITE_KINDS.has(e.kind);
  }
  protected readonly stages = ELEMENT_STAGES;

  protected readonly draft = signal<ElementDraft | null>(null);
  protected readonly photoIds = signal<readonly string[]>([]);
  protected readonly problems = signal<readonly ElementProblem[]>([]);
  protected readonly message = signal('');
  protected readonly query = signal('');
  protected readonly stage = signal<ElementStage | null>(null);
  protected readonly confirming = signal<string | null>(null);
  protected readonly undo = signal<{
    readonly text: string;
    readonly before: readonly CourseElement[];
  } | null>(null);

  private readonly editor = viewChild<ElementRef<HTMLDialogElement>>('editor');

  /** The search and the stage chip, applied to the list. */
  protected readonly shown = computed(() => {
    const q = this.query().trim().toLowerCase();
    const stage = this.stage();
    const kinds = this.i18n.t().elements.kinds;
    return this.store
      .elements()
      .filter(
        (e) =>
          (!stage || e.stage === stage) &&
          (!q ||
            e.code.toLowerCase().includes(q) ||
            e.name.toLowerCase().includes(q) ||
            kinds[e.kind].toLowerCase().includes(q) ||
            e.palmIds.some((p) => this.palmCode(p).toLowerCase().includes(q))),
      );
  });

  constructor() {
    // The edit form is a dialog over the list: no jump to the top.
    effect(() => {
      const open = this.draft() !== null;
      const dialog = this.editor()?.nativeElement;
      if (!dialog) return;
      if (open && !dialog.open) dialog.showModal?.();
      if (!open && dialog.open) dialog.close();
    });
  }

  protected stageCount(stage: ElementStage): number {
    return this.store.elements().filter((e) => e.stage === stage).length;
  }

  protected stageIndex(stage: ElementStage): number {
    return ELEMENT_STAGES.indexOf(stage);
  }

  protected onPlan(e: CourseElement): boolean {
    return !!e.at || !!e.fromId || e.palmIds.length > 0;
  }

  /** Deletes a game and frees the lines tied to it, with an undo. */
  protected async remove(e: CourseElement): Promise<void> {
    this.confirming.set(null);
    if (e.stage === 'handed-over') return;
    const all = this.store.elements();
    const changed = deleteElement(e, all, new Date().toISOString());
    const before = changed
      .map((c) => all.find((x) => x.id === c.id))
      .filter((x): x is CourseElement => !!x);
    for (const c of changed) await this.store.record('element.saved', c);
    const text = this.i18n.t().elements.deleted(e.code);
    this.undo.set({ text, before });
    this.message.set(text);
  }

  protected async undoDelete(): Promise<void> {
    const u = this.undo();
    if (!u) return;
    this.undo.set(null);
    for (const e of u.before) {
      await this.store.record('element.saved', { ...e, deletedAt: null });
    }
    this.message.set(this.i18n.t().elements.restored);
  }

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
    return handoverBlockers(
      e,
      this.store.palmStates(),
      this.bill(e),
      concreteReady(e.id, this.store.pours(), new Date()),
    );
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
    // The form edits only some fields: keep the rest (where the plan put
    // it, the towers it runs between, its GPS fix, a fence's corners, the
    // day it was first loaded).
    const before = d.id ? this.store.state().elements.get(d.id) : undefined;
    await this.store.record('element.saved', {
      ...before,
      ...elementFromDraft(
        d,
        d.id ?? crypto.randomUUID(),
        this.photoIds(),
        before?.at ?? null,
      ),
    });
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
