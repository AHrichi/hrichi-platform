import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  output,
  signal,
  viewChild,
} from '@angular/core';
import type { SiteScreening } from '@ah/products/gabes/data-access';
import {
  absolute,
  BLOCK_ALIGNS,
  BLOCK_SIZES,
  type BlockAlign,
  type BlockSize,
  contrastRatio,
  filmKey,
  filmTicket,
  IMAGE_PLACEMENTS,
  type ImagePlacement,
  type Lang,
  type Localized,
  MIN_ACCENT_CONTRAST,
  MIN_INK_CONTRAST,
  PAPER,
  pathOf,
  printedColors,
  TICKET_BORDERS,
  TICKET_CORNERS,
  TICKET_FONTS,
  TICKET_LAYOUTS,
  TICKET_PRESETS,
  TICKET_SIZES,
  type TicketBlock,
  type TicketDesign,
  type TicketFace,
  type TicketPresetId,
  ticketPreset,
  ticketProblems,
  type TicketSettings,
  type SiteImage,
  withFilmDesign,
} from '@ah/products/gabes/domain/site';
import { GsTicket, printTicketPages } from '@ah/products/gabes/site-ui';
import {
  AhButton,
  AhReorderList,
  AhSegmentedControl,
  AhSelect,
  AhFixAt,
  AhFoldSection,
} from '@ah/ui';
import { TICKET_COPY, WebsiteI18n } from './website-i18n';
import { ImageField } from './image-field';
import { LocField } from './loc-field';

type ColorKey = 'paper' | 'ink' | 'accent';

/** A film the designer offers: from its nights, or with its own design. */
interface FilmChoice {
  readonly key: string;
  readonly title: string;
  /** Its next night (or last one), for the preview. */
  readonly startsAt: string | null;
  readonly poster: string | null;
  readonly own: boolean;
}

/** A film's nights stay on the list this long after they start. */
const RECENT_MS = 6 * 3600_000;

/**
 * The movie ticket's designer (Website page, Tickets tab, 2026-12-24):
 * ready-made designs to start from, the paper, colours with their
 * contrast, a picture, and the blocks the ticket shows, put in order by
 * dragging. The preview is the very component that prints the chair
 * tickets and shows the visitor's ticket, so what is seen is what prints.
 *
 * 2026-12-22 (ADR-0046): a film may get its own design ("Ticket for"); the
 * sections fold away, each saying what it holds; a block's settings open
 * one at a time; and the preview tells the size the ticket prints at,
 * which grows with what it shows.
 */
@Component({
  selector: 'ga-ticket-designer',
  imports: [
    AhButton,
    AhReorderList,
    AhSegmentedControl,
    AhSelect,
    AhFixAt,
    AhFoldSection,
    GsTicket,
    ImageField,
    LocField,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './ticket-designer.html',
  styleUrls: ['../build.scss', './ticket-designer.scss'],
})
export class TicketDesigner {
  readonly tickets = input.required<TicketSettings>();
  readonly brand = input.required<string>();
  readonly logoUrl = input('');
  /** The movie nights the website knows, to offer their films. */
  readonly nights = input<readonly SiteScreening[]>([]);
  /** A film to open on (a night's "Its ticket"); null opens the default. */
  readonly film = input<string | null>(null);
  readonly changed = output<TicketSettings>();

  protected readonly copy = inject(WebsiteI18n);
  protected readonly presets = TICKET_PRESETS;
  protected readonly colorKeys: readonly ColorKey[] = [
    'paper',
    'ink',
    'accent',
  ];
  protected readonly langs: readonly Lang[] = ['fr', 'ar', 'en'];

  protected readonly previewLang = signal<Lang>('fr');
  protected readonly previewUnpaid = signal(true);

  /**
   * The settings as edited here: a second change made before the page
   * hands the first one back builds on it, not on the older input.
   */
  protected readonly local = linkedSignal(() => this.tickets());

  /** Which ticket is edited: '' the default, else a film's key. */
  protected readonly target = linkedSignal(() => filmKey(this.film() ?? ''));
  /** The films to pick from: coming nights first, then past ones. */
  protected readonly films = computed<FilmChoice[]>(() => {
    const out = new Map<string, FilmChoice>();
    const now = Date.now();
    const nights = this.nights()
      .filter((n) => !n.cancelled)
      .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
    const coming = nights.filter(
      (n) => Date.parse(n.startsAt) >= now - RECENT_MS,
    );
    const past = nights.filter((n) => !coming.includes(n)).reverse();
    for (const n of [...coming, ...past]) {
      const key = filmKey(n.title);
      if (!key) continue;
      const had = out.get(key);
      if (!had) {
        out.set(key, {
          key,
          title: n.title.trim(),
          startsAt: n.startsAt,
          poster: n.posterUrl,
          own: false,
        });
      } else if (!had.poster && n.posterUrl) {
        out.set(key, { ...had, poster: n.posterUrl });
      }
    }
    for (const f of this.local().films) {
      const key = filmKey(f.film);
      const had = out.get(key);
      out.set(
        key,
        had
          ? { ...had, own: true }
          : { key, title: f.film, startsAt: null, poster: null, own: true },
      );
    }
    return [...out.values()];
  });
  /** The film being designed; null for the default ticket. */
  protected readonly chosen = computed(
    () => this.films().find((f) => f.key === this.target()) ?? null,
  );
  /** The chosen film's own ticket; null for the default or a film without. */
  private readonly own = computed(() => {
    const f = this.chosen();
    return f ? filmTicket(this.local(), f.title) : null;
  });
  /** A film printing the default: nothing to edit until it gets its own. */
  protected readonly usesDefault = computed(
    () => !!this.chosen() && !this.own(),
  );
  /** The design the controls edit: the film's own, else the default. */
  protected readonly design = computed(
    () => this.own()?.design ?? this.local().design,
  );
  protected readonly targetOptions = computed(() => [
    { value: '', label: this.copy.tk().everyFilm },
    ...this.films().map((f) => ({
      value: f.key,
      label: f.title + (f.own ? this.copy.tk().ownMark : ''),
    })),
  ]);

  /** A block whose size, alignment and colour are open; one at a time. */
  protected readonly openBlock = signal<TicketBlock['field'] | null>(null);
  protected readonly shownCount = computed(
    () => this.design().blocks.filter((b) => b.visible).length,
  );
  protected readonly linesWritten = computed(
    () =>
      this.design().lines.filter((l) => (l.fr + l.ar + l.en).trim() !== '')
        .length,
  );

  private readonly preview = viewChild<GsTicket>('previewTicket');
  /** How big the edited ticket prints, measured from the preview. */
  protected readonly printed = computed(() => this.preview()?.printedSize());
  /** Taller than a card's paper: its content made it grow. */
  protected readonly grown = computed(() => {
    const paper = PAPER[this.design().size].heightMm;
    const p = this.printed();
    return paper !== null && !!p && p.heightMm > paper ? paper : null;
  });
  protected readonly receipt = computed(
    () => PAPER[this.design().size].receipt,
  );
  protected readonly problems = computed(() => ticketProblems(this.design()));

  protected readonly sizeOptions = computed(() =>
    TICKET_SIZES.map((v) => ({ value: v, label: this.copy.tk().sizes[v] })),
  );
  protected readonly layoutOptions = computed(() =>
    TICKET_LAYOUTS.map((v) => ({ value: v, label: this.copy.tk().layouts[v] })),
  );
  protected readonly fontOptions = computed(() =>
    TICKET_FONTS.map((v) => ({ value: v, label: this.copy.tk().fonts[v] })),
  );
  protected readonly borderOptions = computed(() =>
    TICKET_BORDERS.map((v) => ({ value: v, label: this.copy.tk().borders[v] })),
  );
  protected readonly cornerOptions = computed(() =>
    TICKET_CORNERS.map((v) => ({
      value: v,
      label: this.copy.tk().cornerNames[v],
    })),
  );
  protected readonly placementOptions = computed(() =>
    IMAGE_PLACEMENTS.map((v) => ({
      value: v,
      label: this.copy.tk().placements[v],
    })),
  );
  protected readonly blockSizeOptions = computed(() =>
    BLOCK_SIZES.map((v) => ({ value: v, label: this.copy.tk().sizeNames[v] })),
  );
  protected readonly alignOptions = computed(() =>
    BLOCK_ALIGNS.map((v) => ({
      value: v,
      label: this.copy.tk().alignNames[v],
    })),
  );
  protected readonly langOptions = computed(() =>
    this.langs.map((l) => ({ value: l, label: this.copy.t().langs[l] })),
  );

  /** Each colour with how well it reads on the paper, as printed. */
  protected readonly contrasts = computed(() => {
    const c = printedColors(this.design());
    const ink = contrastRatio(c.paper, c.ink);
    const accent = contrastRatio(c.paper, c.accent);
    return {
      paper: null,
      ink: { ratio: ink.toFixed(1), ok: ink >= MIN_INK_CONTRAST },
      accent: { ratio: accent.toFixed(1), ok: accent >= MIN_ACCENT_CONTRAST },
    } as const;
  });

  protected readonly blockName = (b: TicketBlock): string =>
    this.copy.tk().fields[b.field];

  /** Opens a film's ticket, or the default one (null): "Show me". */
  pick(film: string | null): void {
    this.setTarget(film ? filmKey(film) : '');
  }

  protected setTarget(key: string | null): void {
    this.target.set(key ?? '');
    this.openBlock.set(null);
  }

  /** The chosen film starts its own design from the default. */
  protected giveOwn(): void {
    const f = this.chosen();
    if (!f) return;
    this.emit(withFilmDesign(this.local(), f.title, this.local().design));
  }

  /** The chosen film prints the default again. */
  protected dropOwn(): void {
    const f = this.chosen();
    if (f) this.emit(withFilmDesign(this.local(), f.title, null));
  }

  protected usePoster(): void {
    const poster = this.chosen()?.poster;
    if (poster) this.setImage({ url: poster, alt: { fr: '', ar: '', en: '' } });
  }

  /** A block's size and alignment, said short on its line. */
  protected blockSummary(b: TicketBlock): string {
    const x = this.copy.tk();
    return `${x.sizeNames[b.size]} · ${x.alignNames[b.align]}`;
  }

  protected toggleBlock(field: TicketBlock['field']): void {
    this.openBlock.update((open) => (open === field ? null : field));
  }

  /** A made-up ticket in the preview's language. */
  protected readonly face = computed<TicketFace>(() =>
    this.sampleFace(this.previewLang(), this.previewUnpaid()),
  );

  /** Each ready-made design, drawn small with the same sample. */
  protected readonly presetDesigns = computed(() =>
    TICKET_PRESETS.map((id) => ({
      id,
      design: this.withLines(ticketPreset(id)),
    })),
  );
  protected readonly smallFace = computed(() =>
    this.sampleFace(this.copy.lang(), false),
  );

  protected applyPreset(id: TicketPresetId): void {
    this.setDesign(this.withLines(ticketPreset(id)));
  }

  protected set<K extends keyof TicketDesign>(
    key: K,
    value: TicketDesign[K],
  ): void {
    this.setDesign({ ...this.design(), [key]: value });
  }

  protected setColor(key: ColorKey, event: Event): void {
    const v = (event.target as HTMLInputElement).value.trim().toLowerCase();
    if (/^#[0-9a-f]{6}$/.test(v)) this.set(key, v);
  }

  protected setImage(img: SiteImage | null): void {
    const old = this.design().image;
    this.set(
      'image',
      img
        ? {
            url: img.url,
            placement: old?.placement ?? 'top',
            strength: old?.strength ?? 25,
          }
        : null,
    );
  }

  protected setPlacement(placement: ImagePlacement): void {
    const img = this.design().image;
    if (img) this.set('image', { ...img, placement });
  }

  protected setStrength(event: Event): void {
    const img = this.design().image;
    const strength = Math.round(
      Number((event.target as HTMLInputElement).value),
    );
    if (img) this.set('image', { ...img, strength });
  }

  protected setBlocks(blocks: readonly TicketBlock[]): void {
    this.set('blocks', blocks);
  }

  protected editBlock(
    field: TicketBlock['field'],
    change: Partial<TicketBlock>,
  ): void {
    this.set(
      'blocks',
      this.design().blocks.map((b) =>
        b.field === field ? { ...b, ...change } : b,
      ),
    );
  }

  protected setBlockSize(field: TicketBlock['field'], size: BlockSize): void {
    this.editBlock(field, { size });
  }

  protected setBlockAlign(
    field: TicketBlock['field'],
    align: BlockAlign,
  ): void {
    this.editBlock(field, { align });
  }

  protected setLine(i: number, value: Localized): void {
    const d = this.design();
    const lines = [...d.lines];
    const was = lines[i]!;
    lines[i] = value;
    // A first line typed in is meant to be seen: its block comes on.
    const field = (['line1', 'line2', 'line3'] as const)[i]!;
    const empty = (l: Localized) => !(l.fr + l.ar + l.en).trim();
    const turnOn = empty(was) && !empty(value);
    this.setDesign({
      ...d,
      lines,
      blocks: turnOn
        ? d.blocks.map((b) => (b.field === field ? { ...b, visible: true } : b))
        : d.blocks,
    });
  }

  protected setPayNote(value: Localized): void {
    this.emit({ ...this.local(), payNote: value });
  }

  /** One test ticket, on a page of the ticket's own size. */
  protected printTest(): void {
    const size = this.printed();
    document.body.classList.add('printing-ticket');
    const done = () => {
      document.body.classList.remove('printing-ticket');
      window.removeEventListener('afterprint', done);
    };
    window.addEventListener('afterprint', done);
    if (size) printTicketPages(size);
    else window.print();
  }

  private setDesign(design: TicketDesign): void {
    const f = this.chosen();
    if (!f) {
      this.emit({ ...this.local(), design });
    } else if (this.own()) {
      this.emit(withFilmDesign(this.local(), f.title, design));
    }
  }

  private emit(next: TicketSettings): void {
    this.local.set(next);
    this.changed.emit(next);
  }

  /** A ready-made design keeps the owner's own lines. */
  private withLines(d: TicketDesign): TicketDesign {
    const mine = this.design();
    return {
      ...d,
      lines: mine.lines,
      blocks: d.blocks.map((b) => {
        const kept = mine.blocks.find((x) => x.field === b.field);
        return b.field.startsWith('line') && kept
          ? { ...b, visible: kept.visible }
          : b;
      }),
      image: d.image ?? mine.image,
    };
  }

  private sampleFace(lang: Lang, unpaid: boolean): TicketFace {
    const s = TICKET_COPY[lang].sample;
    const film = this.chosen();
    return {
      lang,
      brand: this.brand(),
      logoUrl: this.logoUrl(),
      film: film?.title ?? s.film,
      when: new Intl.DateTimeFormat(lang === 'ar' ? 'ar-TN' : lang, {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        hour: '2-digit',
        minute: '2-digit',
        timeZone: 'Africa/Tunis',
      }).format(new Date(film?.startsAt ?? '2026-12-26T20:00:00Z')),
      seatLabel: s.seatLabel,
      seat: s.seat,
      zone: s.zone,
      people: s.people,
      price: s.price,
      name: s.name,
      pay: unpaid ? s.payBy : '',
      codeLabel: s.codeLabel,
      code: 'K7M2QX9A',
      qrText: absolute(pathOf(lang, 'ticket', 'K7M2QX9A')),
      scan: s.scan,
      stamp: '',
    };
  }
}
