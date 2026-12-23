import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  linkedSignal,
  signal,
} from '@angular/core';
import { newRowId } from '@ah/products/gabes/domain';
import {
  addPitches,
  type CampExtra,
  type CampPitch,
  type CampSettings,
  campSettingsProblems,
  dinars,
  FACILITIES,
  type Facility,
  MAX_EXTRAS,
  MAX_PITCHES,
  parseDinars,
  PITCH_KINDS,
  type PitchKind,
  sleepsIn,
} from '@ah/products/gabes/domain/site';
import {
  AhBadge,
  AhButton,
  AhCheckItem,
  AhFoldSection,
  AhHint,
  AhStepper,
  AhSwitch,
} from '@ah/ui';
import { LocField } from '../website/loc-field';
import { CampStore } from './camp-store';
import { CampsI18n } from './camps-i18n';

/** Prices as typed, by field, until they read as one. */
type Typed = Readonly<Record<string, string>>;

/**
 * The camping site, set up once (ADR-0050): how many it sleeps, its hours,
 * prices, tents, extras, what it has, and what visitors read. The website
 * shows it when the switch at the top is on.
 */
@Component({
  selector: 'ga-camp-settings',
  imports: [
    AhBadge,
    AhButton,
    AhCheckItem,
    AhFoldSection,
    AhHint,
    AhStepper,
    AhSwitch,
    LocField,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './camp-settings.html',
  styleUrls: ['../build.scss', './camps.scss'],
})
export class CampSettingsForm {
  protected readonly i18n = inject(CampsI18n);
  protected readonly store = inject(CampStore);

  protected readonly draft = linkedSignal<CampSettings>(() =>
    this.store.settings(),
  );
  private readonly typed = signal<Typed>({});
  protected readonly message = signal('');

  protected readonly kinds = PITCH_KINDS;
  protected readonly facilities = FACILITIES;
  protected readonly maxPitches = MAX_PITCHES;
  protected readonly maxExtras = MAX_EXTRAS;

  /** The "add several" row. */
  protected readonly count = signal(4);
  protected readonly kind = signal<PitchKind>('tent');
  protected readonly sleeps = signal(4);
  protected readonly letter = signal('T');

  protected readonly beds = computed(() => sleepsIn(this.draft().pitches));

  // What each part says while it is folded.
  protected readonly basicsSummary = computed(() => {
    const d = this.draft();
    const people = this.i18n.t().people(this.i18n.num(d.capacity));
    return `${people} · ${d.arrive} → ${d.leave}`;
  });
  protected readonly pricesSummary = computed(() => {
    const d = this.draft();
    const t = this.i18n.t().site;
    const priced = [
      [t.adult, d.adultMillimes] as const,
      [t.child, d.childMillimes] as const,
    ].flatMap(([name, m]) =>
      m === null ? [] : [`${name}: ${this.i18n.money(m)}`],
    );
    return priced.join(' · ') || t.priceUnset;
  });
  protected readonly extrasSummary = computed(() => {
    const names = this.draft().extras.map((x) => this.i18n.local(x.name));
    return (
      this.i18n.list(names.filter(Boolean)) || this.i18n.t().site.extrasNone
    );
  });
  protected readonly facilitiesSummary = computed(() => {
    const t = this.i18n.t().site;
    return (
      this.i18n.list(this.draft().facilities.map((f) => t.facility[f])) ||
      t.facilitiesNone
    );
  });
  /** Which languages a text is missing in, or that all are written. */
  protected readonly textsSummary = computed(() => {
    const d = this.draft();
    const t = this.i18n.t().site;
    const missing = (['ar', 'fr', 'en'] as const).filter((l) =>
      [d.included, d.bring, d.rules].some((text) => !text[l].trim()),
    );
    return missing.length
      ? t.textsMissing(this.i18n.list(missing.map((l) => t.langs[l])))
      : t.textsReady;
  });
  protected readonly changed = computed(
    () =>
      Object.keys(this.typed()).length > 0 ||
      JSON.stringify(this.draft()) !== JSON.stringify(this.store.settings()),
  );
  protected readonly problems = computed(() => {
    const seen = new Set<string>();
    return campSettingsProblems(this.draft()).filter(
      (p) => !seen.has(p.code) && seen.add(p.code),
    );
  });
  protected readonly badPrice = computed(() =>
    Object.values(this.typed()).some((v) => !this.reads(v)),
  );
  /** `sleeps-less` only warns; the others stop the save. */
  protected readonly blocked = computed(
    () =>
      this.badPrice() || this.problems().some((p) => p.code !== 'sleeps-less'),
  );

  protected patch(change: Partial<CampSettings>): void {
    this.message.set('');
    this.draft.update((d) => ({ ...d, ...change }));
  }

  protected value(event: Event): string {
    return (event.target as HTMLInputElement | HTMLSelectElement).value;
  }

  /** A whole number typed, or null for an empty box. */
  protected whole(event: Event, max: number): number | null {
    const v = this.value(event).trim();
    return /^\d+$/.test(v) && Number(v) > 0 ? Math.min(max, Number(v)) : null;
  }

  protected price(key: string, millimes: number | null): string {
    return this.typed()[key] ?? (millimes === null ? '' : dinars(millimes));
  }

  protected isBad(key: string): boolean {
    const v = this.typed()[key];
    return v !== undefined && !this.reads(v);
  }

  protected setAdult(event: Event): void {
    this.setPrice('adult', event, (m) => this.patch({ adultMillimes: m }));
  }

  protected setChild(event: Event): void {
    this.setPrice('child', event, (m) => this.patch({ childMillimes: m }));
  }

  protected setExtraPrice(id: string, event: Event): void {
    this.setPrice(`extra-${id}`, event, (m) =>
      this.setExtra(id, { priceMillimes: m }),
    );
  }

  /** Keeps what is typed until it reads as a price, then takes it. */
  private setPrice(
    key: string,
    event: Event,
    take: (millimes: number | null) => void,
  ): void {
    const v = this.value(event);
    this.typed.update((all) => ({ ...all, [key]: v }));
    if (this.reads(v)) take(parseDinars(v));
  }

  protected setPitch(id: string, change: Partial<CampPitch>): void {
    this.patch({
      pitches: this.draft().pitches.map((p) =>
        p.id === id ? { ...p, ...change } : p,
      ),
    });
  }

  protected removePitch(id: string): void {
    this.patch({ pitches: this.draft().pitches.filter((p) => p.id !== id) });
  }

  protected addSeveral(): void {
    this.patch({
      pitches: addPitches(
        this.draft().pitches,
        this.kind(),
        this.count(),
        this.sleeps(),
        this.letter().trim() || 'T',
      ),
    });
  }

  protected asKind(event: Event): PitchKind {
    return this.value(event) as PitchKind;
  }

  protected setExtra(id: string, change: Partial<CampExtra>): void {
    this.patch({
      extras: this.draft().extras.map((x) =>
        x.id === id ? { ...x, ...change } : x,
      ),
    });
  }

  protected addExtra(): void {
    this.patch({
      extras: [
        ...this.draft().extras,
        {
          id: newRowId(),
          name: { ar: '', fr: '', en: '' },
          priceMillimes: null,
        },
      ],
    });
  }

  protected removeExtra(id: string): void {
    this.typed.update((all) =>
      Object.fromEntries(
        Object.entries(all).filter(([k]) => k !== `extra-${id}`),
      ),
    );
    this.patch({ extras: this.draft().extras.filter((x) => x.id !== id) });
  }

  protected setFacility(f: Facility, on: boolean): void {
    this.patch({
      facilities: FACILITIES.filter((x) =>
        x === f ? on : this.draft().facilities.includes(x),
      ),
    });
  }

  protected async save(): Promise<void> {
    if (this.blocked()) return;
    if (await this.store.saveSettings(this.draft())) {
      this.typed.set({});
      this.message.set(this.i18n.t().site.saved);
    }
  }

  private reads(v: string): boolean {
    const m = parseDinars(v);
    return m === null || (m >= 0 && m <= 1_000_000);
  }
}
