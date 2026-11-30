import {
  ChangeDetectionStrategy,
  Component,
  inject,
  signal,
} from '@angular/core';
import { remoteErrorKind } from '@ah/products/gabes/data-access';
import {
  ACTIVITY_KINDS,
  activityFromDraft,
  type ActivityDraft,
  type ActivityKind,
  type ActivityProblem,
  activityProblems,
  type ActivitySetting,
  draftOf,
  DUTY_ROLES,
  type DutyRole,
  type Lang,
} from '@ah/products/gabes/domain';
import { AhButton } from '@ah/ui';
import { ParkBoard } from '../board/park-board';
import { GabesI18n } from '../i18n/gabes-i18n';
import { ActivityIcon } from '../ui/activity-icon';
import { PARK_REMOTE } from '../park/park-remote.token';

const NAME_FIELDS: readonly {
  readonly lang: Lang;
  readonly dir: 'rtl' | 'ltr';
}[] = [
  { lang: 'ar', dir: 'rtl' },
  { lang: 'fr', dir: 'ltr' },
  { lang: 'en', dir: 'ltr' },
];

/**
 * The admin's activities (ADR-0034: run without a developer): what the
 * park runs, the posts to fill before each opens, and whether wind decides,
 * with the limit the venue sets with its inspector. Archiving keeps the
 * history. Needs a connection, and `activities.manage`.
 */
@Component({
  selector: 'ga-activity-editor',
  imports: [ActivityIcon, AhButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './activity-editor.html',
  styleUrls: ['../inputs/inputs.scss', './activity-editor.scss'],
})
export class ActivityEditor {
  protected readonly i18n = inject(GabesI18n);
  private readonly remote = inject(PARK_REMOTE);
  private readonly board = inject(ParkBoard);
  protected readonly kinds = ACTIVITY_KINDS;
  protected readonly roles = DUTY_ROLES;
  protected readonly nameFields = NAME_FIELDS;

  protected readonly settings = signal<readonly ActivitySetting[]>([]);
  /** The form; null while closed. */
  protected readonly draft = signal<ActivityDraft | null>(null);
  protected readonly problems = signal<readonly ActivityProblem[]>([]);
  protected readonly message = signal('');
  protected readonly failure = signal('');
  protected readonly busy = signal(false);

  constructor() {
    void this.load();
  }

  protected open(activity: ActivitySetting | null): void {
    this.draft.set(draftOf(activity));
    this.problems.set([]);
    this.message.set('');
    this.failure.set('');
  }

  protected close(): void {
    this.draft.set(null);
    this.problems.set([]);
  }

  protected value(event: Event): string {
    return (event.target as HTMLInputElement | HTMLSelectElement).value;
  }

  protected setKind(kind: string): void {
    this.patch({ kind: kind as ActivityKind });
  }

  protected setName(lang: Lang, value: string): void {
    const d = this.draft();
    if (d) this.patch({ name: { ...d.name, [lang]: value } });
  }

  protected setPost(index: number, role: string): void {
    const d = this.draft();
    if (!d) return;
    this.patch({
      requiredCrew: d.requiredCrew.map((r, i) =>
        i === index ? (role as DutyRole) : r,
      ),
    });
  }

  protected addPost(): void {
    const d = this.draft();
    if (d) this.patch({ requiredCrew: [...d.requiredCrew, 'host'] });
  }

  protected removePost(index: number): void {
    const d = this.draft();
    if (!d) return;
    this.patch({ requiredCrew: d.requiredCrew.filter((_, i) => i !== index) });
  }

  protected setWind(event: Event): void {
    this.patch({ windSensitive: (event.target as HTMLInputElement).checked });
  }

  protected setLimit(value: string): void {
    this.patch({ windLimit: value });
  }

  protected problemText(problem: ActivityProblem): string {
    const t = this.i18n.t().activityAdmin;
    return problem === 'missing-name'
      ? t.missingName
      : problem === 'no-crew'
        ? t.noCrew
        : t.badWindLimit;
  }

  protected windText(a: ActivitySetting): string {
    const t = this.i18n.t().activityAdmin;
    if (!a.windSensitive) return t.windIgnored;
    return a.windLimitKmh === null
      ? t.noLimit
      : t.limit(this.i18n.num(a.windLimitKmh));
  }

  protected crewText(a: ActivitySetting): string {
    const roles = this.i18n.t().roles;
    return this.i18n.list(a.requiredCrew.map((r) => roles[r]));
  }

  protected async save(event: Event): Promise<void> {
    event.preventDefault();
    const d = this.draft();
    if (!d) return;
    const problems = activityProblems(d);
    this.problems.set(problems);
    if (problems.length > 0) return;
    await this.act(async () => {
      await this.remote.saveActivity(activityFromDraft(d));
      this.draft.set(null);
      this.message.set(this.i18n.t().activityAdmin.saved);
    });
  }

  protected setActive(a: ActivitySetting, active: boolean): Promise<void> {
    return this.act(() => this.remote.setActivityActive(a.id, active));
  }

  /** Runs a change, then reloads the list and the board. */
  private async act(change: () => Promise<void>): Promise<void> {
    if (this.busy()) return;
    const t = this.i18n.t().activityAdmin;
    this.busy.set(true);
    this.failure.set('');
    try {
      await change();
      await Promise.all([this.load(), this.board.load()]);
    } catch (error) {
      const kind = remoteErrorKind(error);
      this.failure.set(
        kind === 'offline'
          ? t.offline
          : kind === 'rejected' && /not-allowed|row-level/i.test(String(error))
            ? t.notAllowed
            : t.failed,
      );
    } finally {
      this.busy.set(false);
    }
  }

  private patch(change: Partial<ActivityDraft>): void {
    const d = this.draft();
    if (d) this.draft.set({ ...d, ...change });
  }

  private async load(): Promise<void> {
    try {
      this.settings.set(await this.remote.activitySettings());
    } catch {
      this.failure.set(this.i18n.t().activityAdmin.offline);
    }
  }
}
