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
  absolute,
  BLOCK_ALIGNS,
  BLOCK_SIZES,
  type BlockAlign,
  type BlockSize,
  contrastRatio,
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
} from '@ah/products/gabes/domain/site';
import { GsTicket } from '@ah/products/gabes/site-ui';
import { AhButton, AhReorderList, AhSegmentedControl, AhSelect } from '@ah/ui';
import { TICKET_COPY, WebsiteI18n } from './website-i18n';
import { ImageField } from './image-field';
import { LocField } from './loc-field';

type ColorKey = 'paper' | 'ink' | 'accent';

/**
 * The movie ticket's designer (Website page, Tickets tab, 2026-12-24):
 * ready-made designs to start from, the paper, colours with their
 * contrast, a picture, and the blocks the ticket shows, put in order by
 * dragging. The preview is the very component that prints the chair
 * tickets and shows the visitor's ticket, so what is seen is what prints.
 */
@Component({
  selector: 'ga-ticket-designer',
  imports: [
    AhButton,
    AhReorderList,
    AhSegmentedControl,
    AhSelect,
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
  protected readonly design = computed(() => this.local().design);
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

  protected printTest(): void {
    document.body.classList.add('printing-ticket');
    const done = () => {
      document.body.classList.remove('printing-ticket');
      window.removeEventListener('afterprint', done);
    };
    window.addEventListener('afterprint', done);
    window.print();
  }

  private setDesign(design: TicketDesign): void {
    this.emit({ ...this.local(), design });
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
    return {
      lang,
      brand: this.brand(),
      logoUrl: this.logoUrl(),
      film: s.film,
      when: new Intl.DateTimeFormat(lang === 'ar' ? 'ar-TN' : lang, {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        hour: '2-digit',
        minute: '2-digit',
        timeZone: 'Africa/Tunis',
      }).format(new Date('2026-12-26T20:00:00Z')),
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
