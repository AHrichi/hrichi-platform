import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import {
  type Course,
  type CoursePerson,
  type CourseRequest,
  type CourseSession,
  mayCertify,
  readNames,
  sessionCounts,
} from '@ah/products/gabes/domain';
import { AhBadge, AhButton, AhSegmentedControl } from '@ah/ui';
import { CourseStore } from './course-store';
import { CoursesI18n } from './courses-i18n';

type Came = 'yes' | 'no' | 'unsaid';

/** Who is on a date, by name: whether they came, and their certificates. */
@Component({
  selector: 'ga-course-names',
  imports: [AhBadge, AhButton, AhSegmentedControl],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './course-names.html',
  styleUrls: ['../build.scss', '../camps/camps.scss', './courses.scss'],
})
export class CourseNames {
  protected readonly i18n = inject(CoursesI18n);
  protected readonly store = inject(CourseStore);

  readonly session = input.required<CourseSession>();
  readonly course = input.required<Course>();
  /** The certificates to print. */
  readonly print = output<readonly CoursePerson[]>();

  /** Names being typed, by request. */
  private readonly typed = signal<Readonly<Record<string, string>>>({});
  protected readonly renaming = signal<string | null>(null);

  protected readonly groups = computed(() =>
    this.store
      .requestsOn(this.session().id)
      .filter((r) => r.status === 'confirmed')
      .map((request) => {
        const people = this.store
          .persons()
          .filter((p) => p.requestId === request.id);
        return { request, people, missing: request.people - people.length };
      }),
  );
  protected readonly counts = computed(() =>
    sessionCounts(this.session(), this.store.requests(), this.store.persons()),
  );
  protected readonly certified = computed(() =>
    this.groups()
      .flatMap((g) => g.people)
      .filter((p) => p.certificateNo),
  );
  protected readonly unmarked = computed(() =>
    this.groups()
      .flatMap((g) => g.people)
      .filter((p) => p.came === null),
  );
  /** Who came can be said from the first day on. */
  protected readonly started = computed(
    () => this.store.today() >= this.session().startsOn,
  );
  protected readonly mayGive = computed(() =>
    mayCertify(this.session(), this.course(), this.store.today()),
  );
  protected readonly choices = computed(() => {
    const t = this.i18n.t().names;
    return [
      { value: 'yes' as Came, label: t.came },
      { value: 'no' as Came, label: t.absent },
    ];
  });

  protected cameOf(p: CoursePerson): Came {
    return p.came === null ? 'unsaid' : p.came ? 'yes' : 'no';
  }

  protected setCame(p: CoursePerson, came: Came): void {
    if (came === 'unsaid' || came === this.cameOf(p)) return;
    void this.store.run(() =>
      this.store.remote.changePersons([p.id], { came: came === 'yes' }),
    );
  }

  protected everyone(): void {
    const ids = this.unmarked().map((p) => p.id);
    void this.store.run(() =>
      this.store.remote.changePersons(ids, { came: true }),
    );
  }

  protected value(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  protected typedFor(id: string): string {
    return this.typed()[id] ?? '';
  }

  protected type(id: string, event: Event): void {
    const text = this.value(event);
    this.typed.update((all) => ({ ...all, [id]: text }));
  }

  /** New names, without those the group already has. */
  protected fresh(id: string, people: readonly CoursePerson[]): string[] {
    const known = new Set(people.map((p) => p.fullName.toLowerCase()));
    return readNames(this.typedFor(id)).filter(
      (n) => !known.has(n.toLowerCase()),
    );
  }

  protected async addNames(
    request: CourseRequest,
    people: readonly CoursePerson[],
  ): Promise<void> {
    const names = this.fresh(request.id, people);
    if (!names.length) return;
    const done = await this.store.run(() =>
      this.store.remote.addPersons(request.id, names),
    );
    if (done) this.typed.update((all) => ({ ...all, [request.id]: '' }));
  }

  protected async rename(p: CoursePerson, event: Event): Promise<void> {
    event.preventDefault();
    const box = (event.target as HTMLFormElement).querySelector('input');
    const [fullName] = readNames(box?.value ?? '');
    if (!fullName || fullName === p.fullName) {
      this.renaming.set(null);
      return;
    }
    const done = await this.store.run(() =>
      this.store.remote.changePersons([p.id], { fullName }),
    );
    if (done) this.renaming.set(null);
  }

  protected remove(p: CoursePerson): void {
    void this.store.run(() => this.store.remote.removePerson(p.id));
  }

  protected give(): void {
    void this.store.run(() =>
      this.store.remote.giveCertificates(this.session().id),
    );
  }
}
