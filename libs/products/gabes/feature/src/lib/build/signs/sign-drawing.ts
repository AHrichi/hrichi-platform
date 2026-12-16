import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  input,
} from '@angular/core';
import { SIGN_FONT, type SignLayout } from '@ah/products/gabes/domain/signs';
import { SignSymbolGlyph } from './sign-symbol';

/**
 * A sign, drawn from its layout in millimetres: the SVG the editor shows
 * and every export starts from (`sign-export.ts`), so what is on screen is
 * what gets printed. `images` maps a stored image's id to a URL.
 */
@Component({
  selector: 'ga-sign-drawing',
  imports: [SignSymbolGlyph],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let l = layout();
    <svg
      xmlns="http://www.w3.org/2000/svg"
      [attr.viewBox]="'0 0 ' + l.widthMm + ' ' + l.heightMm"
      [attr.width]="l.widthMm + 'mm'"
      [attr.height]="l.heightMm + 'mm'"
      [attr.font-family]="font"
      role="img"
      [attr.aria-label]="label()"
    >
      @for (item of l.items; track $index) {
        @switch (item.kind) {
          @case ('rect') {
            <rect
              [attr.x]="item.x"
              [attr.y]="item.y"
              [attr.width]="item.w"
              [attr.height]="item.h"
              [attr.rx]="item.radius ?? null"
              [attr.fill]="item.fill"
            />
          }
          @case ('text') {
            <text
              [attr.x]="item.x"
              [attr.y]="item.y"
              [attr.font-size]="item.size"
              [attr.font-weight]="item.bold ? 700 : 400"
              [attr.fill]="item.fill"
              [attr.text-anchor]="item.anchor"
              [attr.direction]="item.rtl ? 'rtl' : 'ltr'"
              [attr.lang]="item.lang"
            >
              {{ item.text }}
            </text>
          }
          @case ('disc') {
            <circle
              [attr.cx]="item.cx"
              [attr.cy]="item.cy"
              [attr.r]="item.r"
              [attr.fill]="item.fill"
            />
          }
          @case ('rule') {
            <line
              [attr.x1]="item.x1"
              [attr.y1]="item.y1"
              [attr.x2]="item.x2"
              [attr.y2]="item.y2"
              [attr.stroke]="item.stroke"
              [attr.stroke-width]="item.w"
              stroke-opacity="0.35"
            />
          }
          @case ('symbol') {
            <g
              [gaSignSymbol]="item.id"
              [x]="item.x"
              [y]="item.y"
              [size]="item.w"
            ></g>
          }
          @case ('alert') {
            <g
              [attr.transform]="
                'translate(' +
                item.x +
                ' ' +
                item.y +
                ') scale(' +
                item.w / 100 +
                ')'
              "
            >
              <polygon
                points="50,6 96,92 4,92"
                [attr.fill]="item.fill"
                [attr.stroke]="item.fill"
                stroke-width="8"
                stroke-linejoin="round"
              />
              <path d="M50 32v30" [attr.stroke]="item.ink" stroke-width="12" />
              <circle cx="50" cy="76" r="6.5" [attr.fill]="item.ink" />
            </g>
          }
          @case ('image') {
            @if (images()[imageId(item.part)]; as href) {
              <image
                [attr.href]="href"
                [attr.x]="item.x"
                [attr.y]="item.y"
                [attr.width]="item.w"
                [attr.height]="item.h"
                preserveAspectRatio="xMidYMid meet"
              />
            } @else {
              <rect
                data-edit-only
                [attr.x]="item.x"
                [attr.y]="item.y"
                [attr.width]="item.w"
                [attr.height]="item.h"
                fill="none"
                stroke="currentColor"
                stroke-opacity="0.5"
                vector-effect="non-scaling-stroke"
                stroke-width="1"
                stroke-dasharray="2 2"
              />
            }
          }
        }
      }
      @if (outline()) {
        <rect
          data-edit-only
          x="0"
          y="0"
          [attr.width]="l.widthMm"
          [attr.height]="l.heightMm"
          fill="none"
          stroke="currentColor"
          stroke-opacity="0.35"
          vector-effect="non-scaling-stroke"
          stroke-width="1"
        />
      }
    </svg>
  `,
  styles: `
    :host {
      display: block;
    }
    svg {
      display: block;
      inline-size: 100%;
      block-size: auto;
    }
    :host(.fit) svg {
      block-size: 100%;
    }
  `,
})
export class SignDrawing {
  readonly layout = input.required<SignLayout>();
  /** Image ids to URLs (object URLs on screen, data URLs in an export). */
  readonly images = input<Readonly<Record<string, string>>>({});
  readonly logoId = input<string | null>(null);
  readonly photoId = input<string | null>(null);
  readonly label = input('');
  /** A faint edge round the sheet, on screen only. */
  readonly outline = input(false);

  protected readonly font = SIGN_FONT;
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected imageId(part: 'logo' | 'photo'): string {
    return (part === 'logo' ? this.logoId() : this.photoId()) ?? '';
  }

  /** The drawn `<svg>`, for exporting. */
  readonly svg = computed(() => this.layout() && this.element());

  element(): SVGSVGElement | null {
    return this.host.nativeElement.querySelector('svg');
  }
}
