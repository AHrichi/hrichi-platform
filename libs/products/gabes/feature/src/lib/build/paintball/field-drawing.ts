import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';
import {
  footprint,
  isWall,
  type PaintballField,
} from '@ah/products/gabes/domain/scene';

/**
 * A paintball field seen from above, small (ADR-0037, paintball addendum):
 * the netting, the playing area and each piece's footprint, walls dark,
 * cover light, team pieces in their colours. For the list of fields,
 * and of houses (their plot and walls).
 */
@Component({
  selector: 'ga-field-drawing',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg
      [class.house]="field().use === 'house'"
      [attr.viewBox]="box()"
      role="img"
      [attr.aria-label]="label()"
      preserveAspectRatio="xMidYMid meet"
    >
      <rect
        class="net"
        [attr.x]="-outer().w / 2"
        [attr.y]="-outer().l / 2"
        [attr.width]="outer().w"
        [attr.height]="outer().l"
      />
      <rect
        class="area"
        [attr.x]="-field().widthM / 2"
        [attr.y]="-field().lengthM / 2"
        [attr.width]="field().widthM"
        [attr.height]="field().lengthM"
      />
      @for (p of shapes(); track p.id) {
        <polygon [attr.points]="p.points" [attr.class]="p.tone" />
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
      block-size: 100%;
    }
    .net {
      fill: var(--color-bg-raised);
      stroke: var(--color-border-control);
      stroke-width: 0.4;
      stroke-dasharray: 1.2 0.8;
    }
    .area {
      fill: var(--color-warning-subtle);
      stroke: var(--color-text-muted);
      stroke-width: 0.3;
    }
    .house .area {
      fill: var(--color-bg-raised);
      stroke-dasharray: 0.6 0.4;
    }
    .wall {
      fill: var(--color-text-default);
    }
    .cover {
      fill: var(--color-text-muted);
    }
    .a {
      fill: var(--color-danger-default);
    }
    .b {
      fill: var(--color-accent-default);
    }
  `,
})
export class FieldDrawing {
  readonly field = input.required<PaintballField>();
  readonly label = input.required<string>();

  protected readonly outer = computed(() => {
    const f = this.field();
    return { w: f.widthM + 2 * f.bufferM, l: f.lengthM + 2 * f.bufferM };
  });
  protected readonly box = computed(() => {
    const o = this.outer();
    return `${-o.w / 2 - 1} ${-o.l / 2 - 1} ${o.w + 2} ${o.l + 2}`;
  });
  // North (+y) is up: SVG's y runs down, so it is flipped.
  protected readonly shapes = computed(() =>
    this.field().pieces.map((p) => ({
      id: p.id,
      points: footprint(p)
        .map((c) => `${c.x.toFixed(2)},${(-c.y).toFixed(2)}`)
        .join(' '),
      tone: p.team ?? (isWall(p.kind) ? 'wall' : 'cover'),
    })),
  );
}
