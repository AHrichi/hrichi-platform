import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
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
      [style.aspect-ratio]="ratio()"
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
  /** A card has a fixed shape; a roll is as long as it needs. */
  protected readonly ratio = computed(() => {
    const p = this.paper();
    return p.heightMm ? `${p.widthMm} / ${p.heightMm}` : null;
  });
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
