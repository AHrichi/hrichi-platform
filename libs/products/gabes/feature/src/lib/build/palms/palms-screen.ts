import {
  ChangeDetectionStrategy,
  Component,
  inject,
  signal,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import type { PalmState } from '@ah/products/gabes/domain';
import { AhBadge, AhButton, type BadgeVariant } from '@ah/ui';
import { BuildI18n } from '../build-i18n';
import { BuildStore } from '../build-store';
import { PalmEditor } from './palm-editor';
import { PageLead } from '../help/page-lead';

export const PALM_TONE: Record<PalmState, BadgeVariant> = {
  'not-verified': 'danger',
  signed: 'success',
  'over-accepted': 'danger',
  'assessment-due': 'warning',
};

/** Every palm used as an anchor, with its state and the pull on it. */
@Component({
  selector: 'ga-palms-screen',
  imports: [PageLead, AhBadge, AhButton, PalmEditor, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let t = i18n.t();
    @let p = t.palms;
    <h1>{{ p.title }}</h1>
    <ga-lead page="palms" />
    <p class="rule">{{ p.rule }}</p>
    <div class="toolbar">
      <span></span>
      @if (!adding()) {
        <button ahButton type="button" (click)="adding.set(true)">
          {{ p.newPalm }}
        </button>
      }
    </div>
    @if (adding()) {
      <ga-palm-editor (done)="added($event)" />
    }
    @if (store.palms().length === 0) {
      <p class="muted">{{ p.none }}</p>
    }
    <ul class="cards">
      @for (palm of store.palms(); track palm.id) {
        @let v = store.palmViews().get(palm.id);
        <li>
          <a
            class="card"
            [routerLink]="['/site/palms', palm.id]"
            [attr.data-tone]="v?.status?.state === 'signed' ? 'ok' : 'bad'"
          >
            <span class="head">
              <strong class="code">{{ palm.code }}</strong>
              @if (v) {
                <ah-badge [variant]="tone[v.status.state]" [dot]="true">
                  {{ p.states[v.status.state] }}
                </ah-badge>
              }
            </span>
            @if (v && v.pull.loads.length > 0) {
              <span>{{ p.largest(i18n.n(v.pull.largestKn, 1)) }}</span>
            }
            @if (v && v.flags.length > 0) {
              <span class="muted"
                >{{ p.flagsTitle }}: {{ i18n.n(v.flags.length, 0) }}</span
              >
            }
          </a>
        </li>
      }
    </ul>
  `,
  styleUrl: '../build.scss',
})
export class PalmsScreen {
  protected readonly i18n = inject(BuildI18n);
  protected readonly store = inject(BuildStore);
  private readonly router = inject(Router);
  protected readonly adding = signal(false);
  protected readonly tone = PALM_TONE;

  protected added(id: string | null): void {
    this.adding.set(false);
    if (id) void this.router.navigate(['/site/palms', id]);
  }
}
