import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { isApproved } from '@ah/products/gabes/domain';
import {
  KNOT_GROUPS,
  KNOTS,
  type Knot,
  type KnotGroup,
  RESCUE_RULES,
} from '@ah/products/gabes/domain/howto';
import { AhBadge } from '@ah/ui';
import { BuildI18n } from '../build-i18n';
import { BuildStore } from '../build-store';
import { GearSketchView } from './gear-sketch';
import { pictureUrl, picturesFor } from './knot-pictures';
import { PageLead } from '../help/page-lead';
import { inParts, More } from '../shared/in-parts';

/**
 * The knots a rescuer and the building crew use (ADR-0037): the rescue
 * rules first, then every knot by group, each a draft in a language until
 * the owner approves it there, like the safety guides.
 */
@Component({
  selector: 'ga-knots-screen',
  imports: [More, PageLead, GearSketchView, AhBadge, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let t = i18n.t();
    @let k = t.knots;
    <h1>{{ k.title }}</h1>
    <ga-lead page="knots" />
    <p class="rule">{{ k.note }}</p>

    <section class="panel" data-tone="bad">
      <h2>{{ k.rules }}</h2>
      <ul class="facts">
        @for (r of rules; track $index) {
          <li>{{ i18n.local(r) }}</li>
        }
      </ul>
    </section>

    <div class="chips" role="group" [attr.aria-label]="k.group">
      <button
        type="button"
        class="chip"
        [attr.aria-pressed]="group() === null"
        (click)="group.set(null)"
      >
        {{ k.all }} <span class="count">{{ knots.length }}</span>
      </button>
      @for (g of groups; track g) {
        <button
          type="button"
          class="chip"
          [attr.aria-pressed]="group() === g"
          (click)="group.set(group() === g ? null : g)"
        >
          {{ k.groups[g] }} <span class="count">{{ count(g) }}</span>
        </button>
      }
    </div>
    <p class="muted" role="status">
      {{ k.count(shown().length) }} ·
      {{ k.approved(approvedCount(), knots.length) }}
    </p>

    <ul class="cards">
      @for (x of parts.items(); track x.id) {
        <li>
          <a
            class="card knot-card"
            [routerLink]="['/guides/knots', x.id]"
            [attr.data-tone]="x.group === 'rescue' ? 'bad' : null"
          >
            @if (x.compare?.[0]; as first) {
              <ga-gear-sketch class="thumb" [sketch]="first.sketch" />
            } @else if (thumb(x); as src) {
              <img
                [src]="src"
                alt=""
                width="88"
                height="88"
                loading="lazy"
                decoding="async"
              />
            }
            <div>
              <h3>{{ i18n.local(x.name) }}</h3>
              <p class="muted">{{ i18n.local(x.use) }}</p>
              <div class="tags">
                <ah-badge variant="neutral">{{ k.groups[x.group] }}</ah-badge>
                @if (approved(x.id)) {
                  <ah-badge variant="success" [dot]="true">{{
                    t.safety.approved
                  }}</ah-badge>
                }
              </div>
            </div>
          </a>
        </li>
      }
    </ul>
    <ga-more [rest]="parts.rest()" (more)="parts.more()" />
  `,
  styleUrls: ['../build.scss', './knots.scss'],
})
export class KnotsScreen {
  protected readonly i18n = inject(BuildI18n);
  private readonly store = inject(BuildStore);

  protected readonly rules = RESCUE_RULES;
  protected readonly knots = KNOTS;
  protected readonly groups = KNOT_GROUPS;
  protected readonly group = signal<KnotGroup | null>(null);
  protected readonly shown = computed(() => {
    const g = this.group();
    return g ? KNOTS.filter((k) => k.group === g) : KNOTS;
  });
  protected readonly parts = inParts(this.shown, 8);
  protected readonly approvedCount = computed(
    () => KNOTS.filter((k) => this.approved(k.id)).length,
  );

  protected count(g: KnotGroup): number {
    return KNOTS.filter((k) => k.group === g).length;
  }

  protected approved(id: string): boolean {
    return isApproved(this.store.state().approvals, id, this.i18n.lang());
  }

  /** The finished knot if there is a photo of it, else its first picture. */
  protected thumb(k: Knot): string | null {
    const list = picturesFor(k.id);
    const pick = list.find((p) => p.kind === 'done') ?? list[0];
    return pick ? pictureUrl(pick) : null;
  }
}
