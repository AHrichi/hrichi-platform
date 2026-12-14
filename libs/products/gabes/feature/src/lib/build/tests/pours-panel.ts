import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  CUBE_AGES,
  type Pour,
  type PourView,
  SPECIMENS,
  STRENGTH_CLASSES,
  type Specimen,
  localDay,
  pourCalendar,
  pourView,
} from '@ah/products/gabes/domain';
import { AhButton, AhNumberField } from '@ah/ui';
import { BuildI18n } from '../build-i18n';
import { BuildStore } from '../build-store';
import { BuildPhotos } from '../shared/build-photos';

const TONE: Record<PourView['status'], string> = {
  curing: 'neutral',
  'due-7': 'warn',
  'due-28': 'warn',
  passed: 'ok',
  failed: 'bad',
  'no-class': 'warn',
};

/**
 * The pour log (ADR-0037): what went into each footing, the cubes made,
 * and their results at 7 and 28 days. The phone's calendar reminds you of
 * the crushing days; an element waits for its 28-day results.
 */
@Component({
  selector: 'ga-pours-panel',
  imports: [AhButton, AhNumberField, BuildPhotos, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './pours-panel.html',
  styleUrls: ['../build.scss', './tests-screen.scss'],
})
export class PoursPanel {
  protected readonly i18n = inject(BuildI18n);
  protected readonly store = inject(BuildStore);
  protected readonly tone = TONE;
  protected readonly specimens = SPECIMENS;
  protected readonly classes = STRENGTH_CLASSES;
  protected readonly ages = CUBE_AGES;

  protected readonly views = computed(() => {
    const now = new Date();
    return this.store.pours().map((p) => pourView(p, now));
  });

  /** The pour being written, or null. */
  protected readonly draft = signal<Pour | null>(null);
  /** Results being added: pour id, age and the loads typed. */
  protected readonly adding = signal<{
    id: string;
    age: number;
    loads: string;
  } | null>(null);
  protected readonly message = signal('');

  protected startNew(): void {
    this.draft.set({
      id: crypto.randomUUID(),
      elementId: null,
      label: '',
      pouredOn: localDay(new Date()),
      slumpMm: null,
      sandMoisturePct: null,
      tempC: null,
      specimen: 'cube-150',
      strengthClass: null,
      made: 6,
      results: [],
      note: '',
      photoIds: [],
    });
  }

  protected edit(p: Pour): void {
    this.draft.set(p);
  }

  protected patch(change: Partial<Pour>): void {
    const d = this.draft();
    if (d) this.draft.set({ ...d, ...change });
  }

  protected elementCode(id: string | null): string {
    if (!id) return '';
    return this.store.elements().find((e) => e.id === id)?.code ?? '';
  }

  protected async save(): Promise<void> {
    const d = this.draft();
    if (!d) return;
    const label = d.label.trim() || this.elementCode(d.elementId);
    if (!label || !d.pouredOn) {
      this.message.set(this.i18n.t().pours.needLabel);
      return;
    }
    await this.store.record('pour.saved', { ...d, label });
    this.draft.set(null);
    this.message.set(this.i18n.t().pours.saved(label));
  }

  protected async remove(p: Pour): Promise<void> {
    await this.store.record('pour.saved', {
      ...p,
      deletedAt: new Date().toISOString(),
    });
    this.draft.set(null);
  }

  protected startResults(p: Pour, age: number): void {
    this.adding.set({ id: p.id, age, loads: '' });
  }

  protected loadsOf(text: string): number[] {
    return text
      .split(/[\s;]+/)
      .map((v) => Number(v.replace(',', '.')))
      .filter((v) => Number.isFinite(v) && v > 0);
  }

  protected async saveResults(p: Pour): Promise<void> {
    const a = this.adding();
    if (!a) return;
    const loadsKn = this.loadsOf(a.loads);
    if (loadsKn.length === 0) return;
    const others = p.results.filter((r) => r.ageDays !== a.age);
    await this.store.record('pour.saved', {
      ...p,
      results: [
        ...others,
        { ageDays: a.age, loadsKn, at: new Date().toISOString() },
      ].sort((x, y) => x.ageDays - y.ageDays),
    });
    this.adding.set(null);
  }

  /** The two crushing days into the phone's calendar. */
  protected calendar(p: Pour): void {
    const t = this.i18n.t().pours;
    const ics = pourCalendar(
      p,
      { day7: t.crushTitle(p.label, 7), day28: t.crushTitle(p.label, 28) },
      new Date(),
    );
    const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `${p.label.replace(/[^\w-]+/g, '-') || 'pour'}.ics`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  protected value(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  protected specimenName(s: Specimen): string {
    return this.i18n.t().tests.specimens[s];
  }
}
