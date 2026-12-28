import {
  ChangeDetectionStrategy,
  Component,
  inject,
  signal,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AhAlert, AhButton } from '@ah/ui';
import { BarqI18n } from '../i18n/barq-i18n';
import { BarqSession, problemOf } from '../state/barq-session';
import { VenueDesk } from '../state/venue-desk';
import { TeamI18n } from './team-i18n';

/**
 * Shown instead of a team page to someone who isn't in the team (yet). It
 * signs them in on the spot, or makes their badge and comes back here, so
 * the first manager goes through two steps without looking for the way.
 */
@Component({
  selector: 'lt-team-gate',
  imports: [AhAlert, AhButton, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let t = i18n.t();
    @let own = team.t();
    @if (desk.state() === 'signed-out') {
      <section class="card" aria-labelledby="gate-title">
        <h2 id="gate-title">{{ own.gate.signedOut }}</h2>
        <ol class="steps">
          @for (step of own.gate.steps; track $index) {
            <li>{{ step }}</li>
          }
        </ol>
        @if (problem(); as message) {
          <ah-alert variant="danger">{{ message }}</ah-alert>
        }
        <div class="actions">
          <button ahButton type="button" [disabled]="busy()" (click)="signIn()">
            {{ busy() ? t.welcome.signingIn : t.welcome.signIn }}
          </button>
          <a
            ahButton="secondary"
            routerLink="/join"
            [queryParams]="{ next: here }"
            >{{ t.welcome.create }}</a
          >
        </div>
      </section>
      <p class="hint">{{ own.gate.free }}</p>
      <ul class="links">
        <li>
          <a routerLink="/staff/arena">{{ own.areas.arena }}</a>
        </li>
        <li>
          <a routerLink="/staff/workshop">{{ own.areas.workshop }}</a>
        </li>
        <li>
          <a routerLink="/staff/guides">{{ own.areas.guides }}</a>
        </li>
        <li>
          <a routerLink="/demo">{{ own.gate.demo }}</a>
        </li>
      </ul>
    } @else if (desk.state() === 'not-staff') {
      <p class="lead">{{ t.staff.notStaff }}</p>
      <form class="card" (submit)="claim($event)" novalidate>
        <h2>{{ t.staff.claimTitle }}</h2>
        <p class="hint">{{ t.staff.claimLead }}</p>
        <div class="field">
          <label for="staff-claim">{{ t.staff.claimCode }}</label>
          <input
            id="staff-claim"
            class="input"
            type="password"
            autocomplete="off"
            [value]="code()"
            (input)="code.set($any($event.target).value)"
          />
        </div>
        @if (desk.problem(); as problem) {
          <ah-alert variant="danger">{{ i18n.problem(problem) }}</ah-alert>
        }
        <div class="actions">
          <button ahButton type="submit" [disabled]="desk.busy()">
            {{ t.staff.claimSubmit }}
          </button>
        </div>
      </form>
    } @else {
      <p class="hint" role="status">…</p>
    }
  `,
  styleUrl: '../screens/screen.scss',
  styles: `
    :host {
      display: grid;
      gap: var(--space-4);
    }

    .steps {
      display: grid;
      gap: var(--space-2);
      margin: 0;
      padding-inline-start: var(--space-5);
    }
  `,
})
export class TeamGate {
  protected readonly i18n = inject(BarqI18n);
  protected readonly team = inject(TeamI18n);
  protected readonly desk = inject(VenueDesk);
  private readonly session = inject(BarqSession);
  protected readonly here = inject(Router).url.split(/[?#]/)[0];
  protected readonly code = signal('');
  protected readonly busy = signal(false);
  protected readonly problem = signal<string | null>(null);

  protected async signIn(): Promise<void> {
    this.busy.set(true);
    this.problem.set(null);
    try {
      await this.session.signIn();
    } catch (error) {
      this.problem.set(this.i18n.error(problemOf(error).code));
    } finally {
      this.busy.set(false);
    }
  }

  protected claim(event: Event): void {
    event.preventDefault();
    void this.desk.claimVenue(this.code());
  }
}
