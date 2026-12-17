import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  billOfMaterials,
  type CalculatorId,
  concreteReady,
  elementFile,
  fenceCorners,
  polygonArea,
  handoverBlockers,
  inspectionPassed,
  type Inspection,
  type CheckKey,
  type Reading,
  type UpkeepView,
} from '@ah/products/gabes/domain';
import { AhButton, AhFoldSection } from '@ah/ui';
import { map } from 'rxjs';
import { BuildI18n } from '../build-i18n';
import { BuildStore } from '../build-store';
import { BuildPhotos } from '../shared/build-photos';

/**
 * An element's file (ADR-0037): every record about it on one page, to hand
 * to the assessor, the insurer or the authorities, printed or saved as a
 * PDF from the phone's print menu. It only gathers what was recorded.
 */
@Component({
  selector: 'ga-element-file-screen',
  imports: [AhFoldSection, AhButton, BuildPhotos, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './element-file-screen.html',
  styleUrls: ['../build.scss', './element-file-screen.scss'],
})
export class ElementFileScreen {
  protected readonly i18n = inject(BuildI18n);
  protected readonly store = inject(BuildStore);
  private readonly id = toSignal(
    inject(ActivatedRoute).paramMap.pipe(map((p) => p.get('id') ?? '')),
    { initialValue: '' },
  );
  protected readonly printedOn = new Date().toISOString();

  protected readonly file = computed(() =>
    elementFile(this.store.state(), this.id(), new Date()),
  );

  /** Why it can't be handed over yet, as the elements screen says. */
  protected readonly blockers = computed(() => {
    const f = this.file();
    if (!f) return [];
    return handoverBlockers(
      f.element,
      this.store.palmStates(),
      billOfMaterials(f.element, this.store.state().movements),
      concreteReady(f.element.id, this.store.pours(), new Date()),
    );
  });

  protected palmCode(id: string): string {
    return this.store.state().palms.get(id)?.code ?? '?';
  }

  /** A closed fence's area, m². */
  protected readonly fenceArea = computed(() => {
    const e = this.file()?.element;
    return e?.kind === 'fence' && e.closed
      ? polygonArea(fenceCorners(e))
      : null;
  });

  protected print(): void {
    globalThis.print?.();
  }

  protected calcName(id: CalculatorId): string {
    const tabs = this.i18n.t().calc.tabs;
    return id === 'cut-list' ? tabs.cuts : tabs[id];
  }

  protected entries(
    values: Readonly<Record<string, number | string | boolean>>,
  ) {
    return Object.entries(values).map(([k, v]) => ({
      k,
      v: typeof v === 'number' ? this.i18n.n(v, 3) : String(v),
    }));
  }

  protected readingValue(r: Reading): string {
    const n = (v: number, d: number) => this.i18n.n(v, d);
    const acc = r.accuracy === null ? '' : ` ± ${n(r.accuracy, 1)}`;
    switch (r.kind) {
      case 'tension':
        return (
          `${n(r.value, 2)} kN` +
          (r.value2 === null ? '' : ` · ${n(r.value2, 2)} Hz`)
        );
      case 'length':
      case 'height':
        return `${n(r.value, 2)} m${acc}`;
      case 'position':
        return `${n(r.value, 6)}, ${n(r.value2 ?? 0, 6)}${acc}`;
      default:
        return (
          `${n(r.value, 1)}°` +
          (r.value2 === null ? '' : ` / ${n(r.value2, 1)}°`) +
          acc
        );
    }
  }

  protected passed = inspectionPassed;

  protected isTension = (r: Reading): boolean => r.kind === 'tension';

  protected faults(i: Inspection): string {
    const p = this.i18n.t().inspect.points;
    return (Object.keys(i.checks) as CheckKey[])
      .filter((k) => i.checks[k] === false)
      .map((k) => p[k])
      .join(', ');
  }

  protected upkeepLine(v: UpkeepView): string {
    const u = this.i18n.t().upkeep;
    const day = (d: string | null) => (d ? this.i18n.day(d) : '');
    switch (v.status) {
      case 'overdue':
        return u.overdueSince(day(v.due));
      case 'soon':
        return u.dueOn(day(v.due));
      case 'ok':
        return u.nextOn(day(v.due));
      default:
        return u.status[v.status];
    }
  }
}
