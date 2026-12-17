import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';
import {
  FRAME_COLOURS,
  FRAME_GEOMETRY,
  glyphOf,
  signSymbol,
  trianglePoints,
} from '@ah/products/gabes/domain/signs';

/**
 * One safety sign or pictogram, drawn in its ISO 3864-1 frame on a box of
 * `size` mm at (x, y). It is an SVG group, so the sign's drawing and the
 * symbol picker share it, and exports carry it as plain vector shapes.
 */
@Component({
  // An SVG group: its host must be a <g> inside the sign's <svg>.
  // eslint-disable-next-line @angular-eslint/component-selector
  selector: 'g[gaSignSymbol]',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (symbol(); as s) {
      @let c = colours();
      <svg:g [attr.transform]="transform()">
        @switch (s.frame) {
          @case ('prohibition') {
            <svg:circle cx="50" cy="50" r="50" [attr.fill]="c.fill" />
          }
          @case ('mandatory') {
            <svg:circle cx="50" cy="50" r="50" [attr.fill]="c.fill" />
          }
          @case ('warning') {
            <svg:polygon
              [attr.points]="outerTriangle"
              [attr.fill]="c.band"
              [attr.stroke]="c.band"
              [attr.stroke-width]="g.warning.corner * 2"
              stroke-linejoin="round"
            />
            <svg:polygon
              [attr.points]="innerTriangle"
              [attr.fill]="c.fill"
              [attr.stroke]="c.fill"
              stroke-width="2"
              stroke-linejoin="round"
            />
          }
          @case ('info') {
            <svg:rect
              x="1.5"
              y="1.5"
              width="97"
              height="97"
              [attr.rx]="g.info.corner"
              [attr.fill]="c.fill"
              [attr.stroke]="c.band"
              [attr.stroke-width]="g.info.border"
            />
          }
          @default {
            <svg:rect
              width="100"
              height="100"
              [attr.rx]="g.safe.corner"
              [attr.fill]="c.fill"
            />
          }
        }
        <svg:g [attr.transform]="glyphTransform()">
          @for (p of glyph(); track $index) {
            @if (p.w) {
              <svg:path
                [attr.d]="p.d"
                fill="none"
                [attr.stroke]="c.ink"
                [attr.stroke-width]="p.w"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
            } @else {
              <svg:path
                [attr.d]="p.d"
                [attr.fill]="c.ink"
                fill-rule="evenodd"
              />
            }
          }
        </svg:g>
        @if (s.frame === 'prohibition') {
          <!-- The band and bar go over the symbol (ISO 3864-1). -->
          <svg:circle
            cx="50"
            cy="50"
            [attr.r]="50 - g.prohibition.band / 2"
            fill="none"
            [attr.stroke]="c.band"
            [attr.stroke-width]="g.prohibition.band"
          />
          <svg:line
            x1="21.7"
            y1="21.7"
            x2="78.3"
            y2="78.3"
            [attr.stroke]="c.band"
            [attr.stroke-width]="g.prohibition.bar"
          />
        }
      </svg:g>
    }
  `,
})
export class SignSymbolGlyph {
  readonly id = input.required<string>({ alias: 'gaSignSymbol' });
  readonly x = input(0);
  readonly y = input(0);
  readonly size = input(100);

  protected readonly g = FRAME_GEOMETRY;
  protected readonly outerTriangle = trianglePoints(
    FRAME_GEOMETRY.warning.corner,
  );
  protected readonly innerTriangle = trianglePoints(
    FRAME_GEOMETRY.warning.band + 1,
  );

  protected readonly symbol = computed(() => signSymbol(this.id()));
  protected readonly colours = computed(() => {
    const s = this.symbol();
    return FRAME_COLOURS[s?.frame ?? 'info'];
  });
  protected readonly glyph = computed(() => {
    const s = this.symbol();
    return s ? glyphOf(s) : [];
  });

  protected readonly transform = computed(
    () => `translate(${this.x()} ${this.y()}) scale(${this.size() / 100})`,
  );

  protected readonly glyphTransform = computed(() => {
    const s = this.symbol();
    if (!s) return '';
    const box = FRAME_GEOMETRY[s.frame].glyph;
    const k = box.size / 100;
    const turn = s.rotate ? ` rotate(${s.rotate} 50 50)` : '';
    return `translate(${box.x} ${box.y}) scale(${k})${turn}`;
  });
}
