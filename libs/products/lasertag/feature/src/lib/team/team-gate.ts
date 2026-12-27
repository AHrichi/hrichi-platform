import {
  ChangeDetectionStrategy,
  Component,
  inject,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { AhAlert, AhButton } from '@ah/ui';
import { BarqI18n } from '../i18n/barq-i18n';
import { VenueDesk } from '../state/venue-desk';
import { TeamI18n } from './team-i18n';

/** Shown instead of a team page to someone who isn't in the team (yet). */
@Component({
  selector: 'lt-team-gate',
  imports: [AhAlert, AhButton, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let t = i18n.t();
    @let own = team.t();
    @if (desk.state() === 'signed-out') {
      <ah-alert variant="info">{{ own.gate.signedOut }}</ah-alert>
      <div class="actions">
        <a ahButton routerLink="/">{{ t.welcome.signIn }}</a>
        <a ahButton="secondary" routerLink="/demo">{{ own.gate.demo }}</a>
      </div>
      <p class="hint">{{ own.gate.free }}</p>
      <ul class="links">
        <li>
          <a routerLink="/staff/workshop">{{ own.areas.workshop }}</a>
        </li>
        <li>
          <a routerLink="/staff/guides">{{ own.areas.guides }}</a>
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
  `,
})
export class TeamGate {
  protected readonly i18n = inject(BarqI18n);
  protected readonly team = inject(TeamI18n);
  protected readonly desk = inject(VenueDesk);
  protected readonly code = signal('');

  protected claim(event: Event): void {
    event.preventDefault();
    void this.desk.claimVenue(this.code());
  }
}
