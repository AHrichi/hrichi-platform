import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { Router } from '@angular/router';
import { AhButton } from '@ah/ui';
import { GabesI18n } from '../i18n/gabes-i18n';
import { ParkSession, type SignInProblem } from '../park/park-session';

/** Staff sign in with the name and password the admin gave them. */
@Component({
  selector: 'ga-sign-in-screen',
  imports: [AhButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './sign-in-screen.html',
  styleUrls: ['../inputs/inputs.scss', './sign-in-screen.scss'],
})
export class SignInScreen {
  protected readonly i18n = inject(GabesI18n);
  private readonly session = inject(ParkSession);
  private readonly router = inject(Router);
  protected readonly name = signal('');
  protected readonly password = signal('');
  protected readonly problem = signal<SignInProblem | null>(null);
  protected readonly busy = signal(false);
  /** Signed in, but dismissed or never added to the team. */
  protected readonly notStaff = computed(
    () => this.session.status() === 'not-staff',
  );

  protected value(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  protected async submit(event: Event): Promise<void> {
    event.preventDefault();
    if (this.busy()) return;
    this.busy.set(true);
    this.problem.set(null);
    const problem = await this.session.signIn(this.name(), this.password());
    this.busy.set(false);
    if (problem) {
      this.problem.set(problem);
      return;
    }
    const status = this.session.status();
    if (status === 'needs-password')
      await this.router.navigateByUrl('/password');
    else if (status === 'ready') await this.router.navigateByUrl('/');
  }
}
