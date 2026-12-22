import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import {
  PAPER,
  printedColors,
  printedLayout,
  qrPath,
  STUB_FIELDS,
  type TicketBlock,
  type TicketDesign,
  type TicketFace,
  ticketLines,
} from '@ah/products/gabes/domain/site';
import type { PrintedSize } from './ticket-print';

/** A block ready to draw: its words, or `qr`. */
interface Drawn {
  readonly block: TicketBlock;
  readonly label: string;
  readonly value: string;
}

/**
 * A movie ticket drawn from the owner's design (2026-12-24): the same
 * component prints the chair tickets at the park and shows the visitor's
 * ticket on the website, so both look the same. It is sized in millimetres
 * when printed and fits its box on a screen. The QR code is always black
 * on white, with its quiet zone, whatever the paper's colour.
 *
 * Its paper gives its width and its least height: a card grows taller when
 * what it shows needs more room, and a roll is as long as its content
 * (2026-12-22, ADR-0046). `printedSize` says how big it prints.
 */
@Component({
  selector: 'gs-ticket',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // The host is the ticket's size box: the ticket's own units (bites,
  // corners, borders) are a share of its width, not of the page's.
  host: { '[style.--w-mm]': 'paper().widthMm' },
  template: `
    <article
      class="ticket"
      [attr.lang]="face().lang"
      [attr.dir]="face().lang === 'ar' ? 'rtl' : 'ltr'"
      [attr.data-size]="design().size"
      [attr.data-layout]="layout()"
      [attr.data-font]="design().font"
      [attr.data-border]="design().border"
      [attr.data-corners]="design().corners"
      [attr.aria-label]="label()"
      [style.--paper]="colors().paper"
      [style.--ink]="colors().ink"
      [style.--accent]="colors().accent"
      [style.--h-per-w]="heightPerWidth()"
      #sheet
    >
      @if (image(); as img) {
        @if (img.placement === 'background') {
          <img
            class="bg"
            alt=""
            [src]="img.url"
            [style.opacity]="img.strength / 100"
          />
        }
      }
      <div class="face">
        <div class="main">
          @if (image(); as img) {
            @if (img.placement === 'top') {
              <img class="band" alt="" [src]="img.url" />
            }
          }
          @for (d of mainBlocks(); track d.block.field) {
            <ng-container
              [ngTemplateOutlet]="draw"
              [ngTemplateOutletContext]="{ $implicit: d }"
            />
          }
        </div>
        @if (stubBlocks().length) {
          <div class="stub">
            @for (d of stubBlocks(); track d.block.field) {
              <ng-container
                [ngTemplateOutlet]="draw"
                [ngTemplateOutletContext]="{ $implicit: d }"
              />
            }
          </div>
        }
      </div>
      @if (face().stamp) {
        <p class="stamp" role="status">{{ face().stamp }}</p>
      }
    </article>

    <ng-template #draw let-d>
      <div
        class="blk"
        [attr.data-field]="d.block.field"
        [attr.data-size]="d.block.size"
        [attr.data-align]="d.block.align"
        [class.accent]="d.block.accent"
      >
        @switch (d.block.field) {
          @case ('qr') {
            <svg
              class="qr"
              role="img"
              [attr.aria-label]="face().codeLabel + ' ' + face().code"
              [attr.viewBox]="qrBox()"
              shape-rendering="crispEdges"
            >
              <rect
                [attr.x]="-2"
                [attr.y]="-2"
                [attr.width]="qr().size + 4"
                [attr.height]="qr().size + 4"
                fill="#fff"
              />
              <path [attr.d]="qr().d" fill="#000" />
            </svg>
          }
          @case ('logo') {
            <img class="logo" [src]="d.value" [alt]="face().brand" />
          }
          @default {
            @if (d.label) {
              <span class="lbl">{{ d.label }}</span>
            }
            <!-- A code or a chair reads left to right, in its place in the line. -->
            <span class="val">
              @if (d.block.field === 'code' || d.block.field === 'seat') {
                <bdi dir="ltr">{{ d.value }}</bdi>
              } @else {
                {{ d.value }}
              }
            </span>
          }
        }
      </div>
    </ng-template>
  `,
  styleUrl: './ticket.scss',
  imports: [NgTemplateOutlet],
})
export class GsTicket {
  readonly design = input.required<TicketDesign>();
  readonly face = input.required<TicketFace>();

  protected readonly paper = computed(() => PAPER[this.design().size]);
  /** A card is at least its paper's height; a roll, as long as it needs. */
  protected readonly heightPerWidth = computed(() => {
    const p = this.paper();
    return p.heightMm ? p.heightMm / p.widthMm : 0;
  });

  private readonly sheet = viewChild<ElementRef<HTMLElement>>('sheet');
  /** Height over width of the ticket as drawn; 0 until it is measured. */
  private readonly drawnRatio = signal(0);

  /**
   * How big the ticket prints, in whole millimetres: its paper's width, and
   * the height its content takes at that width (never less than a card's).
   * The drawing scales with its width, so the screen's shape is the paper's.
   */
  readonly printedSize = computed<PrintedSize>(() => {
    const p = this.paper();
    const drawn = Math.ceil(p.widthMm * this.drawnRatio());
    return {
      widthMm: p.widthMm,
      heightMm: Math.max(p.heightMm ?? 0, drawn),
    };
  });

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      const el = this.sheet()?.nativeElement;
      if (!el || typeof ResizeObserver === 'undefined') return;
      const measure = () => {
        const { width, height } = el.getBoundingClientRect();
        if (width > 0) this.drawnRatio.set(height / width);
      };
      const watch = new ResizeObserver(measure);
      watch.observe(el);
      measure();
      destroyRef.onDestroy(() => watch.disconnect());
    });
  }
  protected readonly colors = computed(() => printedColors(this.design()));
  protected readonly layout = computed(() => printedLayout(this.design()));
  protected readonly image = computed(() =>
    // A receipt printer can't print a picture well: it is left off.
    this.paper().receipt ? null : this.design().image,
  );
  protected readonly qr = computed(() => qrPath(this.face().qrText));
  protected readonly qrBox = computed(
    () => `-2 -2 ${this.qr().size + 4} ${this.qr().size + 4}`,
  );
  protected readonly label = computed(
    () => `${this.face().film} · ${this.face().code}`,
  );

  private readonly drawn = computed<Drawn[]>(() => {
    const f = this.face();
    const lines = ticketLines(this.design(), f.lang);
    const words = (b: TicketBlock): [string, string] => {
      switch (b.field) {
        case 'logo':
          return ['', f.logoUrl];
        case 'brand':
          return ['', f.brand];
        case 'film':
          return ['', f.film];
        case 'when':
          return ['', f.when];
        case 'seat':
          return [f.seatLabel, f.seat];
        case 'zone':
          return ['', f.zone];
        case 'people':
          return ['', f.people];
        case 'price':
          return ['', f.price];
        case 'name':
          return ['', f.name];
        case 'pay':
          return ['', f.pay];
        case 'qr':
          return ['', f.qrText];
        case 'code':
          return [f.codeLabel, f.code];
        case 'scan':
          return ['', f.scan];
        case 'line1':
          return ['', lines[0] ?? ''];
        case 'line2':
          return ['', lines[1] ?? ''];
        case 'line3':
          return ['', lines[2] ?? ''];
      }
    };
    return this.design()
      .blocks.filter((b) => b.visible)
      .map((block) => {
        const [label, value] = words(block);
        return { block, label, value };
      })
      .filter((d) => d.value.trim() !== '');
  });

  protected readonly mainBlocks = computed(() =>
    this.layout() === 'stub'
      ? this.drawn().filter((d) => !STUB_FIELDS.includes(d.block.field))
      : this.drawn(),
  );
  protected readonly stubBlocks = computed(() =>
    this.layout() === 'stub'
      ? this.drawn().filter((d) => STUB_FIELDS.includes(d.block.field))
      : [],
  );
}
