import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { type Lang, pathOf } from '@ah/products/gabes/domain/site';
import { UI } from '../i18n/ui-copy';

/** "This page doesn't exist", with the way back. */
@Component({
  selector: 'gs-not-found-block',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="nf wrap">
      <p class="big" aria-hidden="true">404</p>
      <h1>{{ ui().title }}</h1>
      <p>{{ ui().body }}</p>
      <div class="cta">
        <a class="btn" [routerLink]="home()">{{ ui().home }}</a>
        <a class="btn ghost" [routerLink]="activities()">{{ all() }}</a>
      </div>
    </section>
  `,
  styles: `
    .nf {
      padding-block: clamp(4rem, 12vh, 8rem);
      text-align: center;
    }
    .big {
      font-size: clamp(5rem, 20vw, 10rem);
      font-weight: 900;
      line-height: 1;
      margin: 0;
      background: linear-gradient(135deg, var(--accent), var(--glow));
      -webkit-background-clip: text;
      background-clip: text;
      color: transparent;
    }
    .cta {
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      gap: 0.75rem;
      margin-block-start: 1.5rem;
    }
  `,
})
export class NotFoundBlock {
  readonly lang = input.required<Lang>();
  protected readonly ui = computed(() => UI[this.lang()].notFound);
  protected readonly all = computed(() => UI[this.lang()].common.allActivities);
  protected readonly home = computed(() => pathOf(this.lang(), 'home'));
  protected readonly activities = computed(() =>
    pathOf(this.lang(), 'activities'),
  );
}
