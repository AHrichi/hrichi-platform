import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  CONCRETE_TESTS,
  type ConcreteTest,
  MOISTURE_MATERIALS,
  type MoistureMaterial,
  SPECIMENS,
  STRENGTH_CLASSES,
  type Specimen,
  type TestLink,
  type TestTool,
  conformity,
  crushStrength,
  moisturePercent,
  slumpClass,
} from '@ah/products/gabes/domain';
import { AhButton, AhNumberField, AhSegmentedControl } from '@ah/ui';
import { BuildI18n } from '../build-i18n';
import { BuildStore } from '../build-store';
import { PoursPanel } from './pours-panel';
import { PageLead } from '../help/page-lead';

type Tab = 'library' | 'pours' | TestTool;
const TABS: readonly Tab[] = [
  'library',
  'pours',
  'slump',
  'strength',
  'moisture',
];

/**
 * Site tests (ADR-0037): a reference card for each test, with the norm it
 * follows, and three tools that do the sums. Each card links to where its
 * numbers go (the concrete calculator, the level, the weather) and back.
 */
@Component({
  selector: 'ga-tests-screen',
  imports: [
    PageLead,
    AhButton,
    AhNumberField,
    AhSegmentedControl,
    PoursPanel,
    RouterLink,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './tests-screen.html',
  styleUrls: ['../build.scss', './tests-screen.scss'],
})
export class TestsScreen {
  protected readonly i18n = inject(BuildI18n);
  private readonly store = inject(BuildStore);
  private readonly router = inject(Router);

  protected readonly tab = signal<Tab>('library');
  protected readonly tests = CONCRETE_TESTS;
  /** A card opened from a link (`?test=`). */
  protected readonly open = signal<string | null>(null);

  // slump
  protected readonly slumpMm = signal<number | null>(null);
  protected readonly slumpTarget = signal<string>('');
  protected readonly slump = computed(() => {
    const mm = this.slumpMm();
    return mm === null ? null : slumpClass(mm);
  });
  protected readonly slumpClasses = ['S1', 'S2', 'S3', 'S4', 'S5'];

  // strength
  protected readonly specimen = signal<Specimen>('cube-150');
  protected readonly specimens = SPECIMENS;
  protected readonly classes = STRENGTH_CLASSES;
  protected readonly className = signal('');
  protected readonly loads = signal('');
  protected readonly ageDays = signal<number | null>(28);
  protected readonly strengths = computed(() =>
    this.loads()
      .split(/[\s,;]+/)
      .map((v) => Number(v.replace(',', '.')))
      .filter((v) => v > 0)
      .map((kn) => crushStrength(kn, this.specimen()))
      .filter((v): v is number => v !== null),
  );
  protected readonly verdict = computed(() => {
    const cls = this.classes.find((c) => c.name === this.className());
    return cls ? conformity(this.strengths(), cls, this.specimen()) : null;
  });

  // moisture
  protected readonly material = signal<MoistureMaterial>('sand');
  protected readonly materials = MOISTURE_MATERIALS;
  protected readonly pan = signal<number | null>(null);
  protected readonly wet = signal<number | null>(null);
  protected readonly dry = signal<number | null>(null);
  protected readonly moisture = computed(() => {
    const w = this.wet();
    const d = this.dry();
    if (w === null || d === null) return null;
    return moisturePercent(w, d, this.pan() ?? 0);
  });

  constructor() {
    const q = inject(ActivatedRoute).snapshot.queryParamMap;
    const tab = q.get('tab') as Tab | null;
    if (tab && TABS.includes(tab)) this.tab.set(tab);
    const test = q.get('test');
    if (test && CONCRETE_TESTS.some((t) => t.id === test)) {
      this.tab.set('library');
      this.open.set(test);
    }
    const material = q.get('material') as MoistureMaterial | null;
    if (material && MOISTURE_MATERIALS.includes(material)) {
      this.material.set(material);
    }
  }

  protected tabs() {
    const t = this.i18n.t().tests.tabs;
    return TABS.map((value) => ({ value, label: t[value] }));
  }

  protected materialOptions() {
    const m = this.i18n.t().tests.materials;
    return MOISTURE_MATERIALS.map((value) => ({ value, label: m[value] }));
  }

  protected specimenOptions() {
    const s = this.i18n.t().tests.specimens;
    return SPECIMENS.map((value) => ({ value, label: s[value] }));
  }

  protected text(t: ConcreteTest['title']): string {
    return t[this.i18n.lang()];
  }

  /** The card for a tool, to read how to take the sample. */
  protected cardFor(tool: TestTool): ConcreteTest | undefined {
    return CONCRETE_TESTS.find((t) => t.tool === tool);
  }

  protected showCard(id: string): void {
    this.open.set(id);
    this.tab.set('library');
  }

  protected linkPath(l: TestLink): {
    path: string[];
    query: Record<string, string>;
  } {
    switch (l.to) {
      case 'calc':
        return { path: ['/tools/calc'], query: { tab: l.tab } };
      case 'measure':
        return { path: ['/tools/measure'], query: { tab: l.tab } };
      case 'weather':
        return { path: ['/tools/weather'], query: { task: l.task } };
      case 'library':
        return { path: ['/guides/library', l.id], query: {} };
      case 'safety':
        return { path: ['/guides/safety', l.id], query: {} };
    }
  }

  protected linkLabel(l: TestLink): string {
    const t = this.i18n.t().tests.links;
    switch (l.to) {
      case 'calc':
        return t.calc;
      case 'measure':
        return t.measure;
      case 'weather':
        return t.weather;
      case 'library': {
        const item = this.store.items().find((i) => i.id === l.id);
        return item ? item.name[this.i18n.lang()] : t.library;
      }
      case 'safety':
        return t.safety;
    }
  }

  /** The sand's water into the concrete calculator. */
  protected useMoisture(): void {
    const m = this.moisture();
    if (m === null) return;
    void this.router.navigate(['/tools/calc'], {
      queryParams: { tab: 'concrete', moisture: m },
    });
  }
}
