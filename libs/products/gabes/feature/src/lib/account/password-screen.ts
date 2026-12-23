import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  PASSWORD_CHECKS,
  type PasswordCheck,
  passwordChecks,
} from '@ah/products/gabes/domain';
import { AhButton } from '@ah/ui';
import { GabesI18n } from '../i18n/gabes-i18n';
import { type PasswordProblem, ParkSession } from '../park/park-session';

/**
 * A person's own password (ADR-0035, ADR-0055). At first sign-in the
 * one-time password is replaced by theirs; later, `data.change` on the
 * route, anyone signed in changes theirs after typing the current one.
 * The rules show as they type; the server keeps its own.
 */
@Component({
  selector: 'ga-password-screen',
  imports: [AhButton, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './password-screen.html',
  styleUrls: ['../inputs/inputs.scss', './password-screen.scss'],
})
export class PasswordScreen {
  protected readonly i18n = inject(GabesI18n);
  private readonly session = inject(ParkSession);
  private readonly router = inject(Router);
  protected readonly changing =
    inject(ActivatedRoute).snapshot.data['change'] === true;

  protected readonly current = signal('');
  protected readonly password = signal('');
  protected readonly again = signal('');
  protected readonly visible = signal(false);
  protected readonly problem = signal<PasswordProblem | null>(null);
  protected readonly busy = signal(false);
  protected readonly done = signal(false);

  protected readonly checkList = PASSWORD_CHECKS;
  protected readonly checks = computed(() =>
    passwordChecks(this.password(), [this.session.me()?.fullName ?? '']),
  );

  /** Ticked once it holds; with nothing typed yet, nothing is. */
  protected met(check: PasswordCheck): boolean {
    return this.password() !== '' && this.checks()[check];
  }

  protected value(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  protected toggle(event: Event): void {
    this.visible.set((event.target as HTMLInputElement).checked);
  }

  protected async submit(event: Event): Promise<void> {
    event.preventDefault();
    if (this.busy()) return;
    this.busy.set(true);
    const problem = await this.session.changePassword(
      this.password(),
      this.again(),
      this.changing ? this.current() : null,
    );
    this.busy.set(false);
    this.problem.set(problem);
    if (problem) return;
    if (this.changing) {
      this.done.set(true);
      this.current.set('');
      this.password.set('');
      this.again.set('');
    } else {
      await this.router.navigateByUrl('/');
    }
  }
}
