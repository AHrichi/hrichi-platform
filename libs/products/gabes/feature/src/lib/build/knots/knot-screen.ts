import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { isApproved } from '@ah/products/gabes/domain';
import {
  knotById,
  type KnotGroup,
  TIED_GROUPS,
  tutorialsForKnot,
} from '@ah/products/gabes/domain/howto';
import { AhBadge, AhButton, AhFoldSection } from '@ah/ui';
import { map } from 'rxjs';
import { BuildI18n } from '../build-i18n';
import { BuildStore } from '../build-store';
import { VideoCard } from '../shared/video-card';
import { GearSketchView } from './gear-sketch';
import { pictureUrl, picturesFor } from './knot-pictures';
import { RescueRules } from './rescue-rules';

/**
 * One knot or piece of gear: what it is for, when, how to tie or use it, pictures of it tied and in
 * use, what to check and what never to do, then videos. A draft in each
 * language until the owner approves it there (same record as the guides).
 */
@Component({
  selector: 'ga-knot-screen',
  imports: [
    AhFoldSection,
    AhBadge,
    AhButton,
    GearSketchView,
    RouterLink,
    VideoCard,
    RescueRules,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let t = i18n.t();
    @let k = t.knots;
    @let s = t.safety;
    <p>
      <a class="ah-back-link" routerLink="/guides/knots">{{ t.nav.knots }}</a>
    </p>
    @if (knot(); as x) {
      <div class="head">
        <h1>{{ i18n.local(x.name) }}</h1>
        @if (approved()) {
          <ah-badge variant="success" [dot]="true">{{ s.approved }}</ah-badge>
        } @else {
          <ah-badge variant="warning" [dot]="true">{{ s.draft }}</ah-badge>
        }
      </div>
      <p class="lead">{{ i18n.local(x.use) }}</p>
      @if (x.steps.length > 0) {
        <p class="actions run-it">
          <a ahButton [routerLink]="['/guides/do', x.id]">{{ s.stepByStep }}</a>
        </p>
      }
      @if (x.group === 'rescue') {
        <ga-rescue-rules [open]="true" />
      }
      <p class="rule">{{ k.note }}</p>

      <section class="panel">
        <ah-fold-section [heading]="k.when" key="gabes-knot-1">
          <ul class="facts">
            @for (w of x.when; track $index) {
              <li>{{ i18n.local(w) }}</li>
            }
          </ul>
        </ah-fold-section>
      </section>
      @if (x.compare?.length) {
        <section class="panel">
          <ah-fold-section [heading]="k.compare" key="gabes-knot-2">
            <p class="muted">{{ k.compareLead }}</p>
            <ul class="compare">
              @for (c of x.compare; track c.sketch) {
                <li>
                  <ga-gear-sketch
                    [sketch]="c.sketch"
                    [label]="i18n.local(c.name)"
                  />
                  <div>
                    <h3>{{ i18n.local(c.name) }}</h3>
                    <dl>
                      <dt>{{ k.tell }}</dt>
                      <dd>{{ i18n.local(c.tell) }}</dd>
                      <dt>{{ k.useFor }}</dt>
                      <dd>{{ i18n.local(c.use) }}</dd>
                      <dt>{{ k.itsLimit }}</dt>
                      <dd class="limit">{{ i18n.local(c.limit) }}</dd>
                    </dl>
                  </div>
                </li>
              }
            </ul>
          </ah-fold-section>
        </section>
      }
      @if (x.steps.length > 0) {
        <section class="panel">
          <ah-fold-section [heading]="stepsTitle(x.group)" key="gabes-knot-3">
            <ol class="steps">
              @for (st of x.steps; track $index) {
                <li>{{ i18n.local(st) }}</li>
              }
            </ol>
          </ah-fold-section>
        </section>
      }
      @if (pictures().length > 0) {
        <section class="panel">
          <ah-fold-section
            [heading]="k.pictures"
            [summary]="i18n.n(pictures().length, 0)"
            [open]="false"
            key="gabes-knot-pictures"
          >
            <ul class="gallery">
              @for (p of pictures(); track p.file) {
                <li>
                  <figure>
                    <img
                      [src]="url(p)"
                      [alt]="i18n.local(p.caption)"
                      [width]="p.width"
                      [height]="p.height"
                      loading="lazy"
                      decoding="async"
                    />
                    <figcaption>
                      <strong>{{ k.kinds[p.kind] }}:</strong>
                      {{ i18n.local(p.caption) }}
                      <span class="credit">
                        <br />{{ p.author }} · {{ p.licence }} ·
                        <a
                          [href]="p.source"
                          target="_blank"
                          rel="noopener noreferrer"
                          >{{ k.source }}</a
                        >
                      </span>
                    </figcaption>
                  </figure>
                </li>
              }
            </ul>
          </ah-fold-section>
        </section>
      }
      <section class="panel">
        <ah-fold-section [heading]="k.check" key="gabes-knot-5">
          <ul class="facts">
            @for (c of x.check; track $index) {
              <li>{{ i18n.local(c) }}</li>
            }
          </ul>
        </ah-fold-section>
      </section>
      @if (x.limits?.length) {
        <section class="panel" data-tone="warn">
          <ah-fold-section [heading]="k.limits" key="gabes-knot-6">
            <p class="muted">{{ k.limitsLead }}</p>
            <ul class="facts">
              @for (l of x.limits; track $index) {
                <li>{{ i18n.local(l) }}</li>
              }
            </ul>
          </ah-fold-section>
        </section>
      }
      <section class="panel" data-tone="bad">
        <ah-fold-section [heading]="k.never" key="gabes-knot-7">
          <ul class="facts">
            @for (n of x.never; track $index) {
              <li>{{ i18n.local(n) }}</li>
            }
          </ul>
        </ah-fold-section>
      </section>
      @if (videos().length > 0) {
        <section class="panel">
          <ah-fold-section
            [heading]="k.videos"
            [summary]="i18n.n(videos().length, 0)"
            [open]="false"
            key="gabes-knot-videos"
          >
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
  styleUrls: ['../build.scss', './knots.scss'],
})
export class KnotScreen {
  protected readonly i18n = inject(BuildI18n);
  private readonly store = inject(BuildStore);
  private readonly id = toSignal(
    inject(ActivatedRoute).paramMap.pipe(map((p) => p.get('knotId') ?? '')),
    { initialValue: '' },
  );

  protected readonly knot = computed(() => knotById(this.id()) ?? null);
  protected readonly pictures = computed(() => picturesFor(this.id()));
  protected readonly url = pictureUrl;
  protected readonly videos = computed(() => {
    const lang = this.i18n.lang();
    const list = tutorialsForKnot(this.id());
    return [
      ...list.filter((v) => v.lang === lang),
      ...list.filter((v) => v.lang !== lang),
    ];
  });
  protected readonly approved = computed(() =>
    isApproved(this.store.state().approvals, this.id(), this.i18n.lang()),
  );

  /** "How to tie it", "How to put it on" or "How to use it". */
  protected stepsTitle(group: KnotGroup): string {
    const k = this.i18n.t().knots;
    if (TIED_GROUPS.has(group)) return k.steps;
    return group === 'wear' ? k.stepsWear : k.stepsUse;
  }

  protected async approve(): Promise<void> {
    const x = this.knot();
    if (!x) return;
    await this.store.record('guide.approved', {
      guideId: x.id,
      lang: this.i18n.lang(),
      at: new Date().toISOString(),
    });
  }
}
