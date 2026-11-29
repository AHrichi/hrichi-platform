import {
  ChangeDetectionStrategy,
  Component,
  inject,
  signal,
} from '@angular/core';
import {
  type ChildView,
  CONSENT_VERSION,
  type Lang,
  type ProgressView,
  type RecoveryIssued,
} from '@ah/products/lasertag/domain';
import { AhAlert, AhButton } from '@ah/ui';
import { BARQ_LANGUAGES, BarqI18n } from '../../i18n/barq-i18n';
import { BarqSession, problemOf } from '../../state/barq-session';
import { LiveBadge } from '../../ui/live-badge';

type Api = Awaited<ReturnType<BarqSession['api']>>;

/**
 * Family: a guardian's children. Make an account with consent, show the
 * child's badge from this phone, give the child's own phone a passkey,
 * see their level and games, and erase the account.
 */
@Component({
  selector: 'lt-family-screen',
  imports: [AhAlert, AhButton, LiveBadge],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './family-screen.html',
  styleUrls: ['../screen.scss', '../social.scss', './family-screen.scss'],
})
export class FamilyScreen {
  protected readonly i18n = inject(BarqI18n);
  protected readonly session = inject(BarqSession);

  protected readonly children = signal<readonly ChildView[] | null>(null);
  protected readonly progress = signal<Record<string, ProgressView>>({});
  protected readonly shown = signal<string | null>(null);
  protected readonly codes = signal<Record<string, RecoveryIssued>>({});
  protected readonly problem = signal<string | null>(null);
  protected readonly status = signal<string | null>(null);
  protected readonly busy = signal(false);
  protected readonly languages = BARQ_LANGUAGES;

  protected readonly handle = signal('');
  protected readonly name = signal('');
  protected readonly birthYear = signal('');
  protected readonly language = signal<Lang>(this.i18n.lang());
  protected readonly consent = signal(false);

  constructor() {
    void this.attempt((api) => this.load(api));
  }

  protected add(event: Event): void {
    event.preventDefault();
    void this.attempt(async (api) => {
      await api.addChild({
        handle: this.handle(),
        displayName: this.name(),
        birthYear: Number(this.birthYear()),
        language: this.language(),
        consent: this.consent(),
        consentVersion: CONSENT_VERSION,
      });
      this.handle.set('');
      this.name.set('');
      this.birthYear.set('');
      this.consent.set(false);
      await this.load(api);
    });
  }

  protected toggleBadge(id: string): void {
    this.shown.set(this.shown() === id ? null : id);
  }

  protected phoneCode(child: ChildView): void {
    void this.attempt(async (api) => {
      const code = await api.childDeviceCode(child.id);
      this.codes.update((c) => ({ ...c, [child.id]: code }));
    });
  }

  protected remove(child: ChildView): void {
    if (globalThis.confirm?.(this.i18n.t().family.removeConfirm) === false)
      return;
    void this.attempt(async (api) => {
      await api.removeChild(child.id);
      this.status.set(this.i18n.t().family.removed);
      await this.load(api);
    });
  }

  private async load(api: Api): Promise<void> {
    const children = await api.children();
    this.children.set(children);
    const entries = await Promise.all(
      children.map(async (c) => [c.id, await api.childProgress(c.id)] as const),
    );
    this.progress.set(Object.fromEntries(entries));
  }

  private async attempt(work: (api: Api) => Promise<void>): Promise<void> {
    if (!this.session.player()) return;
    this.busy.set(true);
    this.problem.set(null);
    this.status.set(null);
    try {
      await work(await this.session.api());
    } catch (error) {
      this.problem.set(this.i18n.problem(problemOf(error)));
    } finally {
      this.busy.set(false);
    }
  }
}
