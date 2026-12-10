import {
  ChangeDetectionStrategy,
  Component,
  inject,
  signal,
} from '@angular/core';
import { Router } from '@angular/router';
import { AhButton } from '@ah/ui';
import { GabesI18n } from '../i18n/gabes-i18n';
import { type PasswordProblem, ParkSession } from '../park/park-session';

/** First sign-in: the one-time password is replaced by the person's own. */
@Component({
  selector: 'ga-password-screen',
  imports: [AhButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './password-screen.html',
  styleUrl: '../inputs/inputs.scss',
})
export class PasswordScreen {
  protected readonly i18n = inject(GabesI18n);
  private readonly session = inject(ParkSession);
  private readonly router = inject(Router);
  protected readonly password = signal('');
  protected readonly again = signal('');
  protected readonly problem = signal<PasswordProblem | null>(null);
  protected readonly busy = signal(false);

  protected value(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  protected async submit(event: Event): Promise<void> {
    event.preventDefault();
    if (this.busy()) return;
    this.busy.set(true);
    const problem = await this.session.changePassword(
      this.password(),
      this.again(),
    );
    this.busy.set(false);
    this.problem.set(problem);
    if (!problem) await this.router.navigateByUrl('/');
  }
}
