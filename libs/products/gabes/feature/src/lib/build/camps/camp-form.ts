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
  addDays,
  type Camp,
  type CampFields,
  type CampKind,
  isDate,
} from '@ah/products/gabes/domain';
import {
  isClock,
  type Localized,
  parseDinars,
  dinars,
  sleepsIn,
  type SiteImage,
} from '@ah/products/gabes/domain/site';
import { AhButton, AhSegmentedControl, AhStepper, AhSwitch } from '@ah/ui';
import { ParkSession } from '../../park/park-session';
import { ImageField } from '../website/image-field';
import { LocField } from '../website/loc-field';
import { CampStore } from './camp-store';
import { CampsI18n } from './camps-i18n';

interface Draft {
  readonly title: string;
  readonly kind: CampKind;
  readonly startsOn: string;
  readonly nights: number;
  readonly arrive: string;
  readonly leave: string;
  readonly capacity: number;
  /** As typed, in dinars; null follows the site's price and the nights. */
  readonly adult: string | null;
  readonly child: string | null;
  readonly story: Localized;
  readonly posterUrl: string | null;
  readonly published: boolean;
}

type Problem =
  'title' | 'day' | 'past' | 'nights' | 'time' | 'capacity' | 'price';

const EMPTY: Localized = { ar: '', fr: '', en: '' };
const typed = (millimes: number | null) =>
  millimes === null ? '' : dinars(millimes);

/**
 * Plan a camp, or change one (ADR-0050): a name, who it is for, when, how
 * many, the price, and what the website says of it. A new one starts from
 * the camping site's settings, so most of it is already right.
 */
@Component({
  selector: 'ga-camp-form',
  imports: [
    AhButton,
    AhSegmentedControl,
    AhStepper,
    AhSwitch,
    ImageField,
    LocField,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './camp-form.html',
  styleUrls: ['../build.scss', './camps.scss'],
})
export class CampForm {
  protected readonly i18n = inject(CampsI18n);
  protected readonly store = inject(CampStore);
  protected readonly session = inject(ParkSession);

  /** The camp to change; null plans a new one. */
  readonly camp = input<Camp | null>(null);
  /** A new camp's first night, when it is already known. */
  readonly startsOn = input('');
  readonly saved = output<string>();
  readonly closed = output<void>();

  protected readonly tried = signal(false);
  protected readonly draft = linkedSignal<Draft>(() => {
    const c = this.camp();
    const s = this.store.settings();
    return c
      ? {
          title: c.title,
          kind: c.kind,
          startsOn: c.startsOn,
          nights: c.nights,
          arrive: c.arrive,
          leave: c.leave,
          capacity: c.capacity,
          adult: typed(c.adultMillimes),
          child: typed(c.childMillimes),
          story: c.story ?? EMPTY,
          posterUrl: c.posterUrl,
          published: c.published,
        }
      : {
          title: '',
          kind: 'open',
          startsOn: this.startsOn(),
          nights: 1,
          arrive: s.arrive,
          leave: s.leave,
          capacity: s.capacity,
          adult: null,
          child: null,
          story: EMPTY,
          posterUrl: null,
          published: false,
        };
  });

  protected readonly beds = computed(() =>
    sleepsIn(this.store.settings().pitches),
  );
  protected readonly kinds = computed(() =>
    (['open', 'group'] as const).map((value) => ({
      value,
      label: this.i18n.t().kinds[value],
    })),
  );
  /** The price shown: what was typed, or the site's times the nights. */
  protected readonly adult = computed(
    () => this.draft().adult ?? this.usual('adultMillimes'),
  );
  protected readonly child = computed(
    () => this.draft().child ?? this.usual('childMillimes'),
  );
  protected readonly poster = computed<SiteImage | null>(() => {
    const url = this.draft().posterUrl;
    return url ? { url, alt: EMPTY } : null;
  });
  protected readonly earliest = computed(() => {
    const c = this.camp();
    const today = this.store.today();
    return c && c.startsOn < today ? c.startsOn : today;
  });
  protected readonly latest = computed(() => addDays(this.store.today(), 730));

  private readonly found = computed<readonly Problem[]>(() => {
    const d = this.draft();
    const out: Problem[] = [];
    if (!d.title.trim()) out.push('title');
    if (!isDate(d.startsOn)) out.push('day');
    else if (d.startsOn < this.earliest()) out.push('past');
    if (d.nights < 1 || d.nights > 14) out.push('nights');
    if (!isClock(d.arrive) || !isClock(d.leave)) out.push('time');
    if (d.capacity < 1 || d.capacity > 500) out.push('capacity');
    if (
      [this.adult(), this.child()].some((p) => {
        const v = parseDinars(p);
        return v !== null && !(v >= 0 && v <= 1_000_000);
      })
    ) {
      out.push('price');
    }
    return out;
  });
  protected readonly problems = computed(() =>
    this.tried() ? this.found() : [],
  );

  protected patch(change: Partial<Draft>): void {
    this.draft.update((d) => ({ ...d, ...change }));
  }

  protected value(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  protected has(p: Problem): boolean {
    return this.problems().includes(p);
  }

  protected async save(event: Event): Promise<void> {
    event.preventDefault();
    this.tried.set(true);
    if (this.found().length) return;
    const d = this.draft();
    const camp = this.camp();
    const story = Object.values(d.story).some((v) => v.trim()) ? d.story : null;
    const fields: CampFields = {
      title: d.title.trim(),
      kind: d.kind,
      startsOn: d.startsOn,
      nights: d.nights,
      arrive: d.arrive,
      leave: d.leave,
      capacity: d.capacity,
      adultMillimes: parseDinars(this.adult()),
      childMillimes: parseDinars(this.child()),
      story,
      posterUrl: d.posterUrl,
      published: d.kind === 'open' && d.published,
      cancelled: camp?.cancelled ?? false,
    };
    let id = camp?.id ?? '';
    const done = await this.store.run(async () => {
      if (camp) await this.store.remote.saveCamp(camp.id, fields);
      else id = await this.store.remote.addCamp(fields);
    });
    if (done) this.saved.emit(id);
  }

  private usual(which: 'adultMillimes' | 'childMillimes'): string {
    const night = this.store.settings()[which];
    return typed(night === null ? null : night * this.draft().nights);
  }
}
