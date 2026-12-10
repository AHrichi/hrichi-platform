import {
  ChangeDetectionStrategy,
  Component,
  inject,
  linkedSignal,
  signal,
} from '@angular/core';
import { remoteErrorKind } from '@ah/products/gabes/data-access';
import {
  checklistFor,
  type ChecklistKind,
  type Lang,
  type Localized,
} from '@ah/products/gabes/domain';
import { AhButton, AhSegmentedControl } from '@ah/ui';
import { ParkBoard } from '../board/park-board';
import { GabesI18n } from '../i18n/gabes-i18n';
import { PARK_REMOTE } from '../park/park-remote.token';

const EMPTY_LINE: Localized = { ar: '', fr: '', en: '' };

/** The language fields of a line, in the order the venue writes them. */
const FIELDS: readonly { readonly lang: Lang; readonly dir: 'rtl' | 'ltr' }[] =
  [
    { lang: 'ar', dir: 'rtl' },
    { lang: 'fr', dir: 'ltr' },
    { lang: 'en', dir: 'ltr' },
  ];

/**
 * Feature 7, the admin side: the venue writes each activity's opening and
 * closing checklist in three languages (ADR-0035: run without a developer).
 * Saving replaces the whole list at once. Who may do this comes with
 * sign-in; the database already allows it only with `activities.manage`.
 */
@Component({
  selector: 'ga-checklist-editor',
  imports: [AhButton, AhSegmentedControl],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './checklist-editor.html',
  styleUrl: './checklist-editor.scss',
})
export class ChecklistEditor {
  protected readonly i18n = inject(GabesI18n);
  protected readonly board = inject(ParkBoard);
  private readonly remote = inject(PARK_REMOTE);
  protected readonly fields = FIELDS;

  protected readonly activityId = linkedSignal(
    () => this.board.activities()[0]?.id ?? '',
  );
  protected readonly kind = signal<ChecklistKind>('opening');
  /** The list being edited; it resets to the saved one on a new choice. */
  protected readonly lines = linkedSignal<Localized[]>(() =>
    checklistFor(this.board.checklists(), this.activityId(), this.kind()).map(
      (i) => ({ ...i.text }),
    ),
  );
  protected readonly saving = signal(false);
  protected readonly message = signal('');
  protected readonly problem = signal('');

  constructor() {
    if (!this.board.loaded()) void this.board.load();
  }

  protected kinds() {
    const t = this.i18n.t().admin;
    return [
      { value: 'opening' as const, label: t.opening },
      { value: 'closing' as const, label: t.closing },
    ];
  }

  protected pick(event: Event): void {
    this.activityId.set((event.target as HTMLSelectElement).value);
    this.clearNotes();
  }

  protected pickKind(kind: ChecklistKind): void {
    this.kind.set(kind);
    this.clearNotes();
  }

  protected edit(index: number, lang: Lang, event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.lines.update((lines) =>
      lines.map((line, i) => (i === index ? { ...line, [lang]: value } : line)),
    );
  }

  protected add(): void {
    this.lines.update((lines) => [...lines, { ...EMPTY_LINE }]);
  }

  protected remove(index: number): void {
    this.lines.update((lines) => lines.filter((_, i) => i !== index));
  }

  protected move(index: number, step: -1 | 1): void {
    this.lines.update((lines) => {
      const target = index + step;
      if (target < 0 || target >= lines.length) return lines;
      const next = [...lines];
      [next[index], next[target]] = [
        next[target] as Localized,
        next[index] as Localized,
      ];
      return next;
    });
  }

  protected lineLabel(index: number): string {
    return this.i18n.t().admin.line(this.i18n.num(index + 1));
  }

  protected fieldLabel(lang: Lang): string {
    const t = this.i18n.t().admin;
    return lang === 'ar' ? t.arabic : lang === 'fr' ? t.french : t.english;
  }

  protected async save(): Promise<void> {
    const t = this.i18n.t().admin;
    this.clearNotes();
    const lines = this.lines().map((l) => ({
      ar: l.ar.trim(),
      fr: l.fr.trim(),
      en: l.en.trim(),
    }));
    if (lines.some((l) => !l.ar || !l.fr || !l.en)) {
      this.problem.set(t.incomplete);
      return;
    }
    this.saving.set(true);
    try {
      await this.remote.saveChecklist(this.activityId(), this.kind(), lines);
      await this.board.load();
      this.message.set(t.saved);
    } catch (error) {
      this.problem.set(
        remoteErrorKind(error) === 'offline' ? t.offline : t.failed,
      );
    } finally {
      this.saving.set(false);
    }
  }

  private clearNotes(): void {
    this.message.set('');
    this.problem.set('');
  }
}
