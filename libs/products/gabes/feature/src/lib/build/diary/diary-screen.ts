import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  type BuildEvent,
  type CrewLine,
  crewHours,
  dayAfter,
  diaryActivity,
  localDay,
  recordKey,
} from '@ah/products/gabes/domain';
import { AhButton, AhNumberField, AhFoldSection } from '@ah/ui';
import { BuildI18n } from '../build-i18n';
import { BuildStore } from '../build-store';
import { ParkSession } from '../../park/park-session';
import { BuildPhotos } from '../shared/build-photos';
import { PageLead } from '../help/page-lead';

/**
 * The site diary (ADR-0037): a page a day. The app fills in what was
 * recorded that day; the owner adds the crew, their hours, the weather as
 * seen on site and a note. Edits two phones made from the same version are
 * listed at the top, so nothing is lost without anyone knowing.
 */
@Component({
  selector: 'ga-diary-screen',
  imports: [
    PageLead,
    AhFoldSection,
    AhButton,
    AhNumberField,
    BuildPhotos,
    RouterLink,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './diary-screen.html',
  styleUrls: ['../build.scss', './diary-screen.scss'],
})
export class DiaryScreen {
  protected readonly i18n = inject(BuildI18n);
  protected readonly store = inject(BuildStore);
  protected readonly session = inject(ParkSession);

  protected readonly today = localDay(new Date());
  protected readonly day = signal(
    /^\d{4}-\d{2}-\d{2}$/.test(
      inject(ActivatedRoute).snapshot.queryParamMap.get('day') ?? '',
    )
      ? (inject(ActivatedRoute).snapshot.queryParamMap.get('day') as string)
      : this.today,
  );

  protected readonly crew = signal<readonly CrewLine[]>([]);
  protected readonly weather = signal('');
  protected readonly note = signal('');
  protected readonly photoIds = signal<readonly string[]>([]);
  protected readonly message = signal('');

  protected readonly page = computed(
    () => this.store.state().diary.get(this.day()) ?? null,
  );
  protected readonly activity = computed(() =>
    diaryActivity(this.store.log(), this.day()),
  );
  protected readonly hours = computed(() => crewHours(this.crew()));
  protected readonly canStaff = computed(() =>
    this.session.can('staff.manage'),
  );

  constructor() {
    // Load the day's page into the form when the day (or the page) changes.
    effect(() => {
      const p = this.page();
      untracked(() => {
        this.crew.set(p?.crew ?? []);
        this.weather.set(p?.weather ?? '');
        this.note.set(p?.note ?? '');
        this.photoIds.set(p?.photoIds ?? []);
      });
    });
  }

  protected go(days: number): void {
    const next = dayAfter(this.day(), days);
    if (next > this.today) return;
    this.day.set(next);
    this.message.set('');
  }

  protected pick(value: string): void {
    if (/^\d{4}-\d{2}-\d{2}$/.test(value) && value <= this.today) {
      this.day.set(value);
      this.message.set('');
    }
  }

  protected who(by: readonly (string | null)[]): string {
    const d = this.i18n.t().diary;
    const me = this.session.me()?.staffId ?? null;
    if (by.length === 1 && by[0] === me) return d.byYou;
    return d.byPeople(by.length);
  }

  protected addLine(): void {
    this.crew.update((c) => [...c, { name: '', hours: null, task: '' }]);
  }

  protected setLine(i: number, change: Partial<CrewLine>): void {
    this.crew.update((c) =>
      c.map((line, j) => (j === i ? { ...line, ...change } : line)),
    );
  }

  protected removeLine(i: number): void {
    this.crew.update((c) => c.filter((_, j) => j !== i));
  }

  protected async save(): Promise<void> {
    await this.store.record('diary.saved', {
      id: this.day(),
      crew: this.crew()
        .map((c) => ({ ...c, name: c.name.trim(), task: c.task.trim() }))
        .filter((c) => c.name),
      weather: this.weather().trim(),
      note: this.note().trim(),
      photoIds: this.photoIds(),
    });
    this.message.set(this.i18n.t().common.saved);
  }

  protected print(): void {
    globalThis.print?.();
  }

  /** What the conflicting record is, in words. */
  protected conflictWhat(e: BuildEvent): string {
    const d = this.i18n.t().diary;
    const key = recordKey(e) ?? '';
    const data = e.data as unknown as Record<string, unknown>;
    const name =
      (typeof data['code'] === 'string' && data['code']) ||
      (typeof data['label'] === 'string' && data['label']) ||
      (typeof data['name'] === 'string' && data['name']) ||
      key.split(':').at(-1) ||
      '';
    return `${d.kinds[e.kind]}: ${name}`;
  }

  protected time(at: string): string {
    return `${this.i18n.day(localDay(new Date(at)))} ${new Date(at)
      .toTimeString()
      .slice(0, 5)}`;
  }
}
