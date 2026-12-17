import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { type CourseElement } from '@ah/products/gabes/domain';
import {
  newClimbWall,
  normalizeWall,
  tutorialsFor,
  WALL_LIBRARY,
  type WallLibraryEntry,
  type WallLibraryGroup,
  wallChecks,
  wallTower,
} from '@ah/products/gabes/domain/howto';
import { AhBadge, AhButton, AhFoldSection } from '@ah/ui';
import { BuildI18n } from '../build-i18n';
import { BuildStore } from '../build-store';
import { VideoCard } from '../shared/video-card';
import { WallDrawing } from './wall-drawing';
import { WallI18n } from './wall-i18n';
import {
  type WallPicture,
  wallPicturesFor,
  wallPictureUrl,
} from './wall-pictures';

const GROUPS: readonly WallLibraryGroup[] = ['holds', 'build'];

/**
 * The climbing walls (ADR-0037, climbing wall addendum): each wall on the
 * site, drawn small, with where it stands; then the hold library, with
 * photos, and videos on building and setting a wall.
 */
@Component({
  selector: 'ga-walls-screen',
  imports: [
    AhFoldSection,
    AhBadge,
    AhButton,
    RouterLink,
    VideoCard,
    WallDrawing,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let t = i18n.t();
    @let w = wi.w();
    <h1>{{ w.title }}</h1>
    <p class="lead">{{ w.lead }}</p>
    <p class="rule">{{ w.note }}</p>

    <div class="toolbar">
      <p class="muted" role="status">{{ message() }}</p>
      @if (store.canManage()) {
        <button ahButton type="button" (click)="newWall()">
          {{ w.newWall }}
        </button>
      }
    </div>

    @if (walls().length === 0) {
      <section class="panel empty">
        <ah-fold-section [heading]="w.none" key="gabes-walls-1">
          <p class="muted">{{ w.noneLead }}</p>
        </ah-fold-section>
      </section>
    } @else {
      <ul class="cards">
        @for (x of walls(); track x.element.id) {
          <li>
            <a
              class="card wall-card"
              [routerLink]="['/build/walls', x.element.id]"
            >
              <ga-wall-drawing [wall]="x.wall" [label]="w.drawing" />
              <div>
                <h2>
                  <span class="code">{{ x.element.code }}</span>
                  {{ x.element.name || w.untitled }}
                </h2>
                <p class="muted">
                  {{
                    w.size(i18n.n(x.wall.widthM, 2), i18n.n(x.wall.heightM, 2))
                  }}
                  · {{ w.holds(x.wall.holds.length) }} ·
                  {{ w.routes(x.wall.routes.length) }}
                </p>
                <p class="muted">{{ x.where }}</p>
                <div class="tags">
                  <ah-badge variant="neutral">{{
                    w.protections[x.wall.protection]
                  }}</ah-badge>
                  @if (x.bad > 0) {
                    <ah-badge variant="danger" [dot]="true">{{
                      w.levels.bad
                    }}</ah-badge>
                  } @else if (x.warn > 0) {
                    <ah-badge variant="warning" [dot]="true">{{
                      w.levels.warn
                    }}</ah-badge>
                  }
                </div>
              </div>
            </a>
          </li>
        }
      </ul>
    }

    <h2 id="library">{{ w.library }}</h2>
    <p class="lead">{{ w.libraryLead }}</p>
    <div class="chips" role="group" [attr.aria-label]="w.library">
      <button
        type="button"
        class="chip"
        [attr.aria-pressed]="group() === null"
        (click)="group.set(null)"
      >
        {{ t.knots.all }}
        <span class="count">{{ library.length }}</span>
      </button>
      @for (g of groups; track g) {
        <button
          type="button"
          class="chip"
          [attr.aria-pressed]="group() === g"
          (click)="group.set(group() === g ? null : g)"
        >
          {{ w.groups[g] }} <span class="count">{{ count(g) }}</span>
        </button>
      }
    </div>
    <ul class="entries">
      @for (e of shown(); track e.id) {
        <li class="panel entry" [id]="e.id">
          <h3>
            @if (e.kind) {
              <span class="kind">{{ w.kinds[e.kind] }}</span>
              <span class="sep" aria-hidden="true">·</span>
            }
            {{ i18n.local(e.name) }}
          </h3>
          <p>{{ i18n.local(e.use) }}</p>
          @if (pictures(e.id).length > 0) {
            <ul class="gallery">
              @for (p of pictures(e.id); track p.file) {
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
                      {{ i18n.local(p.caption) }}
                      <span class="credit">
                        <br />{{ p.author }} · {{ p.licence }} ·
                        <a
                          [href]="p.source"
                          target="_blank"
                          rel="noopener noreferrer"
                          >{{ w.source }}</a
                        >
                      </span>
                    </figcaption>
                  </figure>
                </li>
              }
            </ul>
          }
          <ul class="facts">
            @for (tip of e.tips; track $index) {
              <li>{{ i18n.local(tip) }}</li>
            }
          </ul>
        </li>
      }
    </ul>

    @if (videos().length > 0) {
      <h2>{{ w.videos }}</h2>
      <p class="muted">{{ w.videosNote }}</p>
      <ul class="video-list">
        @for (v of videos(); track v.youtubeId) {
          <li><ga-video [video]="v" /></li>
        }
      </ul>
    }
  `,
  styleUrls: ['../build.scss', '../knots/knots.scss', './walls.scss'],
})
export class WallsScreen {
  protected readonly i18n = inject(BuildI18n);
  protected readonly wi = inject(WallI18n);
  protected readonly store = inject(BuildStore);
  private readonly router = inject(Router);

  protected readonly message = signal('');
  protected readonly groups = GROUPS;
  protected readonly library = WALL_LIBRARY;
  protected readonly group = signal<WallLibraryGroup | null>(null);
  protected readonly shown = computed(() => {
    const g = this.group();
    return g ? WALL_LIBRARY.filter((e) => e.group === g) : WALL_LIBRARY;
  });
  protected readonly url = wallPictureUrl;
  protected readonly videos = computed(() =>
    tutorialsFor('wall', this.i18n.lang()),
  );

  protected readonly walls = computed(() => {
    const all = this.store.state().elements;
    const w = this.wi.w();
    return this.store
      .elements()
      .filter((e) => e.kind === 'climbing-wall')
      .map((element) => {
        const wall = normalizeWall(element.wall);
        const checks = wallChecks(wall);
        return {
          element,
          wall,
          where: this.where(element, all),
          bad: checks.filter((c) => c.level === 'bad').length,
          warn: checks.filter((c) => c.level === 'warn').length,
        };
      })
      .map((x) => ({ ...x, where: x.where || w.notPlaced }));
  });

  private where(
    element: CourseElement,
    all: ReadonlyMap<string, CourseElement>,
  ): string {
    const w = this.wi.w();
    const tower = wallTower(element, all);
    if (tower) {
      const face = normalizeWall(element.wall).face;
      return w.onTower(tower.code, w.faces[face]);
    }
    return element.at ? w.standalone : '';
  }

  protected count(g: WallLibraryGroup): number {
    return WALL_LIBRARY.filter((e) => e.group === g).length;
  }

  protected pictures(entryId: WallLibraryEntry['id']): readonly WallPicture[] {
    return wallPicturesFor(entryId);
  }

  protected async newWall(): Promise<void> {
    const element = newClimbWall(
      crypto.randomUUID(),
      this.store.elements(),
      this.store.palms(),
    );
    await this.store.record('element.saved', element);
    this.message.set(this.wi.w().created(element.code));
    await this.router.navigate(['/build/walls', element.id]);
  }
}
