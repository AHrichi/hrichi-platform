import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  output,
  signal,
} from '@angular/core';
import {
  type Camp,
  type CampBooking,
  nextRollCall,
  peopleIn,
  type RollCall,
  ROLL_CALL_KINDS,
  type RollCallKind,
  rollCallSum,
} from '@ah/products/gabes/domain';
import { AhButton, AhProgressBar, AhSegmentedControl, AhStepper } from '@ah/ui';
import { CampStore } from './camp-store';
import { CampsI18n } from './camps-i18n';

/**
 * Who is there (ADR-0050): each group counted, who is missing by name,
 * and the count written down for good, with who made it and when.
 */
@Component({
  selector: 'ga-camp-roll-call',
  imports: [AhButton, AhProgressBar, AhSegmentedControl, AhStepper],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './camp-roll-call.html',
  styleUrls: ['../build.scss', './camps.scss'],
})
export class CampRollCall {
  protected readonly i18n = inject(CampsI18n);
  protected readonly store = inject(CampStore);

  readonly camp = input.required<Camp>();
  readonly bookings = input.required<readonly CampBooking[]>();
  readonly calls = input.required<readonly RollCall[]>();
  readonly recorded = output<void>();

  protected readonly peopleIn = peopleIn;
  /** The count that makes sense now, until another is picked. */
  protected readonly kind = linkedSignal<RollCallKind>(() =>
    nextRollCall(
      this.camp(),
      this.calls(),
      this.store.today(),
      this.store.clock(),
    ),
  );
  protected readonly kinds = computed(() =>
    ROLL_CALL_KINDS.map((value) => ({
      value,
      label: this.i18n.t().roll.kinds[value],
    })),
  );
  protected readonly counts = signal<Readonly<Record<string, number>>>({});
  protected readonly note = signal('');
  protected readonly message = signal('');

  protected readonly groups = computed(() =>
    this.bookings()
      .filter((b) => b.status === 'confirmed')
      .sort((a, b) => a.name.localeCompare(b.name, this.i18n.lang())),
  );
  protected readonly sum = computed(() =>
    rollCallSum(this.bookings(), this.counts()),
  );
  protected readonly missing = computed(() =>
    this.i18n.list(
      this.sum().missing.map(
        (m) => `${m.booking.name} (${this.i18n.num(m.missing)})`,
      ),
    ),
  );
  protected readonly missingCount = computed(
    () => this.sum().expected - this.sum().present,
  );

  protected set(id: string, n: number): void {
    this.message.set('');
    this.counts.update((all) => ({ ...all, [id]: n }));
  }

  protected everyone(): void {
    this.message.set('');
    this.counts.set(
      Object.fromEntries(this.groups().map((b) => [b.id, peopleIn(b)])),
    );
  }

  protected value(event: Event): string {
    return (event.target as HTMLTextAreaElement).value;
  }

  protected line(c: RollCall): string {
    const t = this.i18n.t().roll;
    return t.line(t.kinds[c.kind], this.i18n.when(c.at), c.byName);
  }

  protected async save(): Promise<void> {
    const { present, expected } = this.sum();
    const done = await this.store.run(() =>
      this.store.remote.addRollCall({
        id: crypto.randomUUID(),
        campId: this.camp().id,
        kind: this.kind(),
        counts: this.counts(),
        present,
        expected,
        note: this.note().trim(),
      }),
    );
    if (!done) return;
    this.counts.set({});
    this.note.set('');
    this.message.set(this.i18n.t().roll.saved);
    this.recorded.emit();
  }
}
