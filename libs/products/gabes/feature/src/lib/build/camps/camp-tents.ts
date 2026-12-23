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
  type Camp,
  type CampBooking,
  holding,
  placeEveryone,
  peopleIn,
  takenByOthers,
  tentProblems,
} from '@ah/products/gabes/domain';
import type { CampPitch } from '@ah/products/gabes/domain/site';
import { AhBadge, AhButton } from '@ah/ui';
import { CampStore } from './camp-store';
import { CampsI18n } from './camps-i18n';

/**
 * Which tent for whom (ADR-0050). "Place everyone" fills in the ones
 * without; each group's tents can then be changed by hand, with a word on
 * what doesn't fit.
 */
@Component({
  selector: 'ga-camp-tents',
  imports: [AhBadge, AhButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './camp-tents.html',
  styleUrls: ['../build.scss', './camps.scss'],
})
export class CampTents {
  protected readonly i18n = inject(CampsI18n);
  protected readonly store = inject(CampStore);

  readonly camp = input.required<Camp>();
  readonly bookings = input.required<readonly CampBooking[]>();
  /** To the settings, where tents are set up. */
  readonly setUp = output<void>();

  /** The group whose tents are being chosen. */
  protected readonly choosing = signal<string | null>(null);
  protected readonly message = signal('');

  protected readonly pitches = computed(() => this.store.settings().pitches);
  /** The biggest groups first: they are the hard ones to place. */
  protected readonly groups = computed(() =>
    holding(this.bookings()).sort((a, b) => peopleIn(b) - peopleIn(a)),
  );
  private readonly elsewhere = computed(() =>
    takenByOthers(this.camp(), this.store.camps(), this.store.bookings()),
  );
  protected readonly problems = computed(() =>
    tentProblems(this.bookings(), this.pitches(), this.elsewhere()),
  );
  protected readonly waiting = computed(
    () => this.groups().filter((b) => !b.pitches.length).length,
  );

  /** Every tent with who has it, the ones this group could use first. */
  protected readonly choices = computed(() => {
    const id = this.choosing();
    const booking = this.groups().find((b) => b.id === id);
    if (!booking) return [];
    const holder = new Map<string, string>();
    for (const b of this.groups()) {
      if (b.id === id) continue;
      for (const p of b.pitches) holder.set(p, b.name);
    }
    return this.pitches()
      .filter((p) => (p.kind === 'own') === booking.ownTent)
      .map((pitch) => ({
        pitch,
        mine: booking.pitches.includes(pitch.id),
        holder: this.elsewhere().has(pitch.id)
          ? this.i18n.t().tents.problems['other-camp']
          : pitch.out
            ? this.i18n.t().tents.problems.out
            : (holder.get(pitch.id) ?? null),
      }))
      .sort((a, b) => Number(!!a.holder) - Number(!!b.holder));
  });

  protected nameOf(id: string): string {
    return this.pitches().find((p) => p.id === id)?.name || '?';
  }

  protected label(p: CampPitch): string {
    const t = this.i18n.t().tents;
    return this.i18n.list([p.name, t.sleeps(this.i18n.num(p.sleeps))]);
  }

  protected problemsOf(b: CampBooking): readonly string[] {
    const t = this.i18n.t().tents.problems;
    return (this.problems().get(b.id) ?? []).map((p) => t[p]);
  }

  protected toggle(b: CampBooking, pitch: string): Promise<boolean> {
    this.message.set('');
    return this.store.changeBooking(b.id, {
      pitches: b.pitches.includes(pitch)
        ? b.pitches.filter((p) => p !== pitch)
        : [...b.pitches, pitch],
    });
  }

  protected async placeAll(): Promise<void> {
    const { given, left } = placeEveryone(
      this.bookings(),
      this.pitches(),
      this.elsewhere(),
    );
    const t = this.i18n.t().tents;
    const done = given.size
      ? await this.store.run(() =>
          Promise.all(
            [...given].map(([id, pitches]) =>
              this.store.remote.changeBooking(id, { pitches }),
            ),
          ),
        )
      : true;
    if (!done) return;
    const names = left.map(
      (id) => this.groups().find((b) => b.id === id)?.name ?? '',
    );
    this.message.set(
      [
        given.size ? t.placed(this.i18n.num(given.size)) : '',
        names.length ? t.left(this.i18n.list(names)) : '',
      ]
        .filter(Boolean)
        .join(' '),
    );
  }
}
