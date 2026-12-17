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
  decimalText,
  type AdviceContext,
  type AdviceOption,
  compassPoint,
  currentLoads,
  currentSignOff,
  diameterFromCircumference,
  fitPullTest,
  isDate,
  type PalmDefect,
  parkDay,
  parsePullSteps,
  testsOf,
} from '@ah/products/gabes/domain';
import { AhBadge, AhButton, AhFoldSection } from '@ah/ui';
import { map } from 'rxjs';
import { AdvicePanel } from '../advice/advice-panel';
import { BuildI18n } from '../build-i18n';
import { BuildStore, type PalmDeletion } from '../build-store';
import { BuildPhotos } from '../shared/build-photos';
import { PalmEditor } from './palm-editor';
import { PALM_TONE } from './palms-screen';

interface SignDraft {
  readonly name: string;
  readonly qualification: string;
  readonly on: string;
  readonly accepted: string;
  readonly next: string;
  readonly note: string;
}

interface TestDraft {
  readonly on: string;
  readonly by: string;
  readonly ropeHeight: string;
  readonly toward: string;
  readonly steps: string;
  readonly note: string;
}

/**
 * One palm (ADR-0037): its measurements, every cable's pull added up, what
 * to bring to the assessment, the pull tests, and the sign-off that alone
 * opens the elements on it.
 */
@Component({
  selector: 'ga-palm-screen',
  imports: [
    AhFoldSection,
    AdvicePanel,
    AhBadge,
    AhButton,
    BuildPhotos,
    PalmEditor,
    RouterLink,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './palm-screen.html',
  styleUrl: '../build.scss',
})
export class PalmScreen {
  protected readonly i18n = inject(BuildI18n);
  protected readonly store = inject(BuildStore);
  private readonly id = toSignal(
    inject(ActivatedRoute).paramMap.pipe(map((p) => p.get('id') ?? '')),
    { initialValue: '' },
  );
  protected readonly tone = PALM_TONE;

  protected readonly editing = signal(false);
  protected readonly sign = signal<SignDraft | null>(null);
  protected readonly signBad = signal(false);
  protected readonly test = signal<TestDraft | null>(null);
  protected readonly testBad = signal(false);

  protected readonly palm = computed(
    () => this.store.state().palms.get(this.id()) ?? null,
  );
  protected readonly view = computed(() =>
    this.store.palmViews().get(this.id()),
  );
  protected readonly loads = computed(() =>
    currentLoads(this.store.state().loads.values(), this.id()),
  );
  protected readonly tests = computed(() =>
    testsOf(this.store.state().pullTests.values(), this.id()).map((t) => ({
      test: t,
      fit: fitPullTest(t.steps),
    })),
  );
  protected readonly signOff = computed(() =>
    currentSignOff(this.store.state().signOffs.values(), this.id()),
  );
  /** Asking before the palm is deleted; then what to undo. */
  protected readonly confirmDelete = signal(false);
  protected readonly deleted = signal<{
    readonly text: string;
    readonly undo: PalmDeletion;
  } | null>(null);
  protected readonly refusedDelete = signal(false);

  protected async deletePalm(): Promise<void> {
    const palm = this.palm();
    this.confirmDelete.set(false);
    if (!palm) return;
    const done = await this.store.deletePalm(palm);
    if (!done) {
      this.refusedDelete.set(true);
      return;
    }
    this.deleted.set({
      text:
        done.elements.length > 0
          ? this.i18n.t().plan.palmDeletedFrom(palm.code, done.elements.length)
          : this.i18n.t().plan.palmDeleted(palm.code),
      undo: done,
    });
  }

  protected async undoDelete(): Promise<void> {
    const d = this.deleted();
    if (!d) return;
    this.deleted.set(null);
    await this.store.restorePalm(d.undo);
  }

  protected readonly elementsOn = computed(() =>
    this.store.elements().filter((e) => e.palmIds.includes(this.id())),
  );
  protected readonly advice = computed<AdviceContext | null>(() => {
    const p = this.palm();
    const v = this.view();
    if (!p || !v) return null;
    return {
      subject: 'palm',
      heightM: p.heightM,
      attachHeightM: p.attachHeightM,
      leanDeg: p.leanDeg,
      horizontalKn: round(v.pull.horizontalKn),
      baseMomentKnm: round(v.pull.baseMomentKnm),
      elements: v.elements,
      state: v.status.state,
      flags: [...v.flags],
    };
  });
  protected readonly tryable: readonly AdviceOption[] = [];

  /** The latest trunk estimate saved from the calculator for this palm. */
  protected readonly estimate = computed(() => {
    const id = this.id();
    const saved = [...this.store.state().calcs.values()]
      .filter((c) => c.calculator === 'palm' && c.inputs['palmId'] === id)
      .sort((a, b) => b.at.localeCompare(a.at))[0];
    if (!saved) return null;
    const cap = Number(saved.results['capacityKn']);
    if (!Number.isFinite(cap)) return null;
    const num = (k: string) => Number(saved.inputs[k] ?? Number.NaN);
    const pull = this.view()?.pull.horizontalKn ?? 0;
    return {
      on: saved.at,
      capacityKn: cap,
      attachM: num('attach'),
      strengthMpa: num('strength'),
      gamma: num('gamma'),
      pullKn: pull,
      share: cap > 0 ? pull / cap : null,
    };
  });

  /** The latest pull test's largest load: the roots' evidence. */
  protected readonly lastTest = computed(() => {
    const t = [...this.tests()].sort((a, b) =>
      b.test.on.localeCompare(a.test.on),
    )[0];
    return t?.fit ? { on: t.test.on, fit: t.fit } : null;
  });

  protected value(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  protected diameter(cm: number): string {
    return this.i18n.n(diameterFromCircumference(cm), 0);
  }

  protected toward(deg: number | null): string {
    if (deg === null) return '—';
    const t = this.i18n.t().measure.points;
    return `${this.i18n.n(deg, 0)}° ${t[compassPoint(deg)]}`;
  }

  protected defectList(defects: readonly PalmDefect[]): string {
    const names = this.i18n.t().palms.defectNames;
    return this.i18n.app.list(defects.map((d) => names[d]));
  }

  protected elementCodes(): string {
    return this.i18n.app.list(this.elementsOn().map((e) => e.code));
  }

  protected elementCode(id: string): string {
    return this.store.state().elements.get(id)?.code ?? '?';
  }

  // ---- sign-off ----

  protected startSign(): void {
    this.sign.set({
      name: '',
      qualification: '',
      on: parkDay(new Date()),
      accepted: '',
      next: '',
      note: '',
    });
    this.signBad.set(false);
  }

  protected patchSign(change: Partial<SignDraft>): void {
    this.sign.update((s) => (s ? { ...s, ...change } : s));
  }

  protected async saveSign(event: Event): Promise<void> {
    event.preventDefault();
    const s = this.sign();
    if (!s) return;
    const accepted = Number(decimalText(s.accepted));
    if (
      !s.name.trim() ||
      !s.qualification.trim() ||
      !isDate(s.on) ||
      !isDate(s.next) ||
      s.next < s.on ||
      !(accepted > 0)
    ) {
      this.signBad.set(true);
      return;
    }
    await this.store.record('signoff.saved', {
      id: crypto.randomUUID(),
      palmId: this.id(),
      name: s.name.trim(),
      qualification: s.qualification.trim(),
      on: s.on,
      acceptedLoadKn: accepted,
      nextAssessmentOn: s.next,
      note: s.note.trim(),
      withdrawn: false,
    });
    this.sign.set(null);
  }

  protected async withdraw(): Promise<void> {
    const s = this.signOff();
    if (!s) return;
    await this.store.record('signoff.saved', {
      ...s,
      id: crypto.randomUUID(),
      on: parkDay(new Date()) > s.on ? parkDay(new Date()) : s.on,
      withdrawn: true,
    });
  }

  // ---- pull tests ----

  protected startTest(): void {
    const p = this.palm();
    this.test.set({
      on: parkDay(new Date()),
      by: '',
      ropeHeight:
        p?.attachHeightM === null || !p ? '' : String(p.attachHeightM),
      toward: '',
      steps: '',
      note: '',
    });
    this.testBad.set(false);
  }

  protected patchTest(change: Partial<TestDraft>): void {
    this.test.update((t) => (t ? { ...t, ...change } : t));
  }

  protected async saveTest(event: Event): Promise<void> {
    event.preventDefault();
    const t = this.test();
    if (!t) return;
    const steps = parsePullSteps(t.steps);
    const height = Number(decimalText(t.ropeHeight));
    const toward = t.toward.trim() ? Number(decimalText(t.toward)) : null;
    if (
      !steps ||
      steps.length < 2 ||
      !isDate(t.on) ||
      !t.by.trim() ||
      !(height > 0) ||
      (toward !== null && !(toward >= 0 && toward < 360))
    ) {
      this.testBad.set(true);
      return;
    }
    await this.store.record('pulltest.saved', {
      id: crypto.randomUUID(),
      palmId: this.id(),
      on: t.on,
      tester: t.by.trim(),
      ropeHeightM: height,
      towardDeg: toward,
      steps,
      note: t.note.trim(),
    });
    this.test.set(null);
  }
}

function round(n: number): number {
  return Math.round(n * 100) / 100;
}
