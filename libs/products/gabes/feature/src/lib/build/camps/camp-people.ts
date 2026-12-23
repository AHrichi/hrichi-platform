import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import type { CampBookingChange } from '@ah/products/gabes/data-access';
import {
  type Camp,
  type CampBooking,
  type CampBookingStatus,
  campCounts,
  extrasWanted,
} from '@ah/products/gabes/domain';
import {
  type Lang,
  LANGS,
  lines,
  normalizePhone,
  text,
  whatsAppLink,
} from '@ah/products/gabes/domain/site';
import { AhBadge, AhButton, AhStepper, type BadgeVariant } from '@ah/ui';
import { WebsiteI18n } from '../website/website-i18n';
import { CampStore } from './camp-store';
import { CAMPS_COPY, CampsI18n, longDay } from './camps-i18n';
import { RefCard } from '../search/ref-card';

interface Draft {
  /** The booking being changed; null: someone new. */
  readonly id: string | null;
  readonly name: string;
  readonly phone: string;
  readonly adults: number;
  readonly children: number;
  readonly ownTent: boolean;
  readonly extras: Readonly<Record<string, number>>;
  readonly note: string;
  readonly lang: Lang;
}

type Problem = 'name' | 'phone' | 'people';

const VARIANT: Readonly<Record<CampBookingStatus, BadgeVariant>> = {
  new: 'accent',
  confirmed: 'success',
  cancelled: 'neutral',
};
/** Those to answer first, then who comes, then who doesn't any more. */
const ORDER: Readonly<Record<CampBookingStatus, number>> = {
  new: 0,
  confirmed: 1,
  cancelled: 2,
};

/**
 * Who comes to a camp (ADR-0050): answer on WhatsApp, confirm, mark paid,
 * and write down whoever calls.
 */
@Component({
  selector: 'ga-camp-people',
  imports: [AhBadge, AhButton, AhStepper, RefCard],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './camp-people.html',
  styleUrls: ['../build.scss', './camps.scss'],
})
export class CampPeople {
  protected readonly i18n = inject(CampsI18n);
  protected readonly store = inject(CampStore);
  private readonly website = inject(WebsiteI18n);

  readonly camp = input.required<Camp>();
  readonly bookings = input.required<readonly CampBooking[]>();

  protected readonly langs = LANGS;
  protected readonly draft = signal<Draft | null>(null);
  protected readonly tried = signal(false);
  private readonly notes = signal<Readonly<Record<string, string>>>({});

  protected readonly rows = computed(() =>
    [...this.bookings()].sort(
      (a, b) =>
        ORDER[a.status] - ORDER[b.status] ||
        a.createdAt.localeCompare(b.createdAt),
    ),
  );
  protected readonly counts = computed(() => campCounts(this.bookings()));
  protected readonly extras = computed(() => this.store.settings().extras);
  /** "7 sleeping bags": what to have ready, over every booking. */
  protected readonly wanted = computed(() =>
    this.named(extrasWanted(this.bookings())),
  );

  private readonly found = computed<readonly Problem[]>(() => {
    const d = this.draft();
    if (!d) return [];
    const out: Problem[] = [];
    if (!d.name.trim()) out.push('name');
    if (d.phone.trim() && !normalizePhone(d.phone)) out.push('phone');
    if (d.adults + d.children < 1) out.push('people');
    return out;
  });
  protected readonly problems = computed(() =>
    this.tried() ? this.found() : [],
  );

  protected variant(b: CampBooking): BadgeVariant {
    return VARIANT[b.status];
  }

  protected langName(lang: Lang): string {
    return this.website.t().langs[lang];
  }

  protected value(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  protected asLang(event: Event): Lang {
    return this.value(event) as Lang;
  }

  protected named(counts: Readonly<Record<string, number>>): string {
    return this.i18n.list(
      Object.entries(counts)
        .filter(([, n]) => n > 0)
        .map(([id, n]) => {
          const extra = this.extras().find((x) => x.id === id);
          return `${this.i18n.num(n)} × ${extra ? this.i18n.local(extra.name) : id}`;
        }),
    );
  }

  protected add(): void {
    this.tried.set(false);
    this.draft.set({
      id: null,
      name: '',
      phone: '',
      adults: 2,
      children: 0,
      ownTent: false,
      extras: {},
      note: '',
      lang: this.i18n.lang(),
    });
  }

  protected edit(b: CampBooking): void {
    this.tried.set(false);
    this.draft.set({
      id: b.id,
      name: b.name,
      phone: b.phone ?? '',
      adults: b.adults,
      children: b.children,
      ownTent: b.ownTent,
      extras: b.extras,
      note: b.note,
      lang: b.lang,
    });
  }

  protected patch(change: Partial<Draft>): void {
    this.draft.update((d) => (d ? { ...d, ...change } : d));
  }

  protected setExtra(id: string, n: number): void {
    const d = this.draft();
    if (d) this.patch({ extras: { ...d.extras, [id]: n } });
  }

  protected async save(event: Event): Promise<void> {
    event.preventDefault();
    this.tried.set(true);
    const d = this.draft();
    if (!d || this.found().length) return;
    const party = {
      name: d.name.trim(),
      phone: normalizePhone(d.phone),
      adults: d.adults,
      children: d.children,
      ownTent: d.ownTent,
      extras: Object.fromEntries(
        Object.entries(d.extras).filter(([, n]) => n > 0),
      ),
      note: d.note.trim(),
    };
    // The language is the visitor's own choice once they have booked.
    const done = d.id
      ? await this.store.changeBooking(d.id, party)
      : await this.store.addBooking(this.camp().id, { ...party, lang: d.lang });
    if (done) this.draft.set(null);
  }

  protected change(
    b: CampBooking,
    change: CampBookingChange,
  ): Promise<boolean> {
    return this.store.changeBooking(b.id, change);
  }

  protected setPaid(b: CampBooking): Promise<boolean> {
    return this.change(b, {
      paidAt: b.paidAt ? null : new Date().toISOString(),
    });
  }

  protected noteOf(b: CampBooking): string {
    return this.notes()[b.id] ?? b.staffNote;
  }

  protected setNote(id: string, event: Event): void {
    const v = this.value(event);
    this.notes.update((all) => ({ ...all, [id]: v }));
  }

  protected async saveNote(b: CampBooking): Promise<void> {
    if (await this.change(b, { staffNote: this.noteOf(b).trim() })) {
      this.notes.update((all) =>
        Object.fromEntries(Object.entries(all).filter(([k]) => k !== b.id)),
      );
    }
  }

  /** WhatsApp, in their language, with what to bring once it's sure. */
  protected reply(b: CampBooking): string | null {
    if (!b.phone) return null;
    const words = CAMPS_COPY[b.lang].folk;
    const c = this.camp();
    const day = longDay(b.lang, c.startsOn);
    if (b.status === 'new') {
      return whatsAppLink(b.phone, words.replyNew(b.name, c.title, day));
    }
    const bring = lines(text(this.store.settings().bring, b.lang));
    return whatsAppLink(
      b.phone,
      [
        words.replyConfirmed(b.name, c.title, day, c.arrive, b.ref),
        ...(bring.length
          ? ['', words.bring, ...bring.map((x) => `• ${x}`)]
          : []),
      ].join('\n'),
    );
  }
}
