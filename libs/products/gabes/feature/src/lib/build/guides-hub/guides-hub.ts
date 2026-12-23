import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { isApproved } from '@ah/products/gabes/domain';
import {
  type Procedure,
  procedureById,
  searchProcedures,
} from '@ah/products/gabes/domain/howto';
import { AhBadge } from '@ah/ui';
import { pagesIn } from '../app-areas';
import { PageTiles } from '../area/page-tiles';
import { BuildStore } from '../build-store';
import { GuidesI18n } from './guides-i18n';
import { RunMemory } from './run-memory';
import { PageLead } from '../help/page-lead';

/**
 * The Guides area's page (ADR-0040): one search over every guide, in any
 * of the three languages; the guide left half done on this phone; and a
 * tile into each kind of guide. Each result opens the step runner.
 */
@Component({
  selector: 'ga-guides-hub',
  imports: [PageLead, AhBadge, PageTiles, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './guides-hub.html',
  styleUrls: ['../build.scss', './guides-hub.scss'],
})
export class GuidesHub {
  protected readonly i18n = inject(GuidesI18n);
  private readonly store = inject(BuildStore);
  private readonly memory = inject(RunMemory);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly pages = pagesIn('guides');
  protected readonly query = signal(
    this.route.snapshot.queryParamMap.get('q') ?? '',
  );
  protected readonly results = computed(() => searchProcedures(this.query()));
  protected readonly searching = computed(() => this.query().trim() !== '');

  /** The guide last left unfinished here, with where it stopped. */
  protected readonly carryOn = computed(() => {
    const run = this.memory.latest();
    const guide = run && procedureById(run.id);
    if (!run || !guide) return null;
    const c = this.i18n.t().hub;
    const s = run.stage;
    const where =
      s.at === 'step'
        ? c.stepOf(this.n(s.index + 1), this.n(guide.steps.length))
        : s.at === 'check'
          ? c.checking
          : c.ready;
    return { guide, where };
  });

  protected n(value: number): string {
    return this.i18n.build.n(value, 0);
  }

  protected local(text: Procedure['title']): string {
    return this.i18n.build.local(text);
  }

  protected draft(p: Procedure): boolean {
    return (
      p.needsApproval &&
      !isApproved(this.store.state().approvals, p.id, this.i18n.lang())
    );
  }

  protected search(value: string): void {
    this.query.set(value);
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { q: value.trim() || null },
      replaceUrl: true,
    });
  }
}
