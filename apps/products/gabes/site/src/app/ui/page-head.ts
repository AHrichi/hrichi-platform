import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

export interface Crumb {
  readonly name: string;
  readonly path: string;
}

/** An inner page's top: the trail back home, the title, one line. */
@Component({
  selector: 'gs-page-head',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="page-head">
      <div class="wrap">
        @if (trail().length > 1) {
          <nav class="crumbs" [attr.aria-label]="trailLabel()">
            <ol>
              @for (c of trail(); track c.path; let last = $last) {
                <li>
                  @if (last) {
                    <span aria-current="page">{{ c.name }}</span>
                  } @else {
                    <a [routerLink]="c.path">{{ c.name }}</a>
                  }
                </li>
              }
            </ol>
          </nav>
        }
        @if (eyebrow()) {
          <p class="eyebrow">{{ eyebrow() }}</p>
        }
        <h1>{{ title() }}</h1>
        @if (lead()) {
          <p class="lead">{{ lead() }}</p>
        }
        <ng-content />
      </div>
    </header>
  `,
  styles: `
    :host {
      display: block;
    }
    .crumbs {
      margin-block-end: 1rem;
    }
    .eyebrow {
      margin-block-start: 0.5rem;
    }
  `,
})
export class PageHead {
  readonly title = input.required<string>();
  readonly lead = input('');
  readonly eyebrow = input('');
  readonly trail = input<readonly Crumb[]>([]);
  readonly trailLabel = input('Breadcrumb');
}
