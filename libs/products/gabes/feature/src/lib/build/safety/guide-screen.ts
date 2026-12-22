import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  CONCRETE_TESTS,
  guideById,
  isApproved,
} from '@ah/products/gabes/domain';
import { tutorialsForGuide } from '@ah/products/gabes/domain/howto';
import { AhBadge, AhButton, AhFoldSection } from '@ah/ui';
import { map } from 'rxjs';
import { BuildI18n } from '../build-i18n';
import { BuildStore } from '../build-store';
import { VideoCard } from '../shared/video-card';

/**
 * One tool guide. It stays a draft in each language until the owner has
 * read it there and approved it: the wording is checked by a person.
 */
@Component({
  selector: 'ga-guide-screen',
  imports: [AhFoldSection, AhBadge, AhButton, RouterLink, VideoCard],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let t = i18n.t();
    @let s = t.safety;
    <p>
      <a class="ah-back-link" routerLink="/guides/safety">{{ t.nav.safety }}</a>
    </p>
    @if (guide(); as g) {
      <div class="head">
        <h1>{{ i18n.local(g.title) }}</h1>
        @if (approved()) {
          <ah-badge variant="success" [dot]="true">{{ s.approved }}</ah-badge>
        } @else {
          <ah-badge variant="warning" [dot]="true">{{ s.draft }}</ah-badge>
        }
      </div>
      <p class="lead">{{ i18n.local(g.use) }}</p>
      <p class="actions run-it">
        <a ahButton [routerLink]="['/guides/do', g.id]">{{ s.stepByStep }}</a>
      </p>
      @if (g.id === 'guide-rescue') {
        <p class="see-also">
          <a routerLink="/guides/knots">{{ t.knots.seeKnots }}</a>
        </p>
      }
      @if (!approved()) {
        <p class="rule">{{ s.draft }}</p>
      }
      <section class="panel">
        <ah-fold-section [heading]="s.wear" key="gabes-guide-1">
          <ul class="facts">
            @for (x of g.wear; track $index) {
              <li>{{ i18n.local(x) }}</li>
            }
          </ul>
        </ah-fold-section>
      </section>
      <section class="panel">
        <ah-fold-section [heading]="s.before" key="gabes-guide-2">
          <ul class="facts">
            @for (x of g.before; track $index) {
              <li>{{ i18n.local(x) }}</li>
            }
          </ul>
        </ah-fold-section>
      </section>
      <section class="panel">
        <ah-fold-section [heading]="s.steps" key="gabes-guide-3">
          <ol>
            @for (x of g.steps; track $index) {
              <li>{{ i18n.local(x) }}</li>
            }
          </ol>
        </ah-fold-section>
      </section>
      <section class="panel" data-tone="bad">
        <ah-fold-section [heading]="s.never" key="gabes-guide-4">
          <ul class="facts">
            @for (x of g.never; track $index) {
              <li>{{ i18n.local(x) }}</li>
            }
          </ul>
        </ah-fold-section>
      </section>
      @if (tests().length > 0) {
        <section class="panel">
          <ah-fold-section [heading]="t.tests.forGuide" key="gabes-guide-5">
            <ul class="facts">
              @for (x of tests(); track x.id) {
                <li>
                  <a
                    [routerLink]="['/site/tests']"
                    [queryParams]="{ test: x.id }"
                    >{{ i18n.local(x.title) }}</a
                  >
                </li>
              }
            </ul>
          </ah-fold-section>
        </section>
      }
      @if (videos().length > 0) {
        <section class="panel">
          <ah-fold-section [heading]="t.howto.related" key="gabes-guide-6">
            <p class="muted">{{ t.howto.note }}</p>
            <ul class="video-list">
              @for (v of videos(); track v.youtubeId) {
                <li><ga-video [video]="v" /></li>
              }
            </ul>
          </ah-fold-section>
        </section>
      }
      @if (!approved()) {
        <div class="actions">
          <button ahButton type="button" (click)="approve()">
            {{ s.approve }}
          </button>
        </div>
      }
    }
  `,
  styles: `
    .video-list {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(15rem, 1fr));
      gap: var(--space-3);
      margin: 0;
      padding: 0;
      list-style: none;
    }
  `,
  styleUrl: '../build.scss',
})
export class GuideScreen {
  protected readonly i18n = inject(BuildI18n);
  private readonly store = inject(BuildStore);
  private readonly id = toSignal(
    inject(ActivatedRoute).paramMap.pipe(map((p) => p.get('guideId') ?? '')),
    { initialValue: '' },
  );

  protected readonly guide = computed(() => guideById(this.id()) ?? null);
  /** Site tests that point back at this guide. */
  protected readonly tests = computed(() =>
    CONCRETE_TESTS.filter((x) =>
      x.links.some((l) => l.to === 'safety' && l.id === this.id()),
    ),
  );
  protected readonly videos = computed(() => {
    const lang = this.i18n.lang();
    const list = tutorialsForGuide(this.id());
    return [
      ...list.filter((v) => v.lang === lang),
      ...list.filter((v) => v.lang !== lang),
    ];
  });
  protected readonly approved = computed(() =>
    isApproved(this.store.state().approvals, this.id(), this.i18n.lang()),
  );

  protected async approve(): Promise<void> {
    const g = this.guide();
    if (!g) return;
    await this.store.record('guide.approved', {
      guideId: g.id,
      lang: this.i18n.lang(),
      at: new Date().toISOString(),
    });
  }
}
