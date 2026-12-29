import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';
import type { Vehicle } from '@ah/products/code-route/domain';

type Point = readonly [x: number, up: number];

/** Side views: the share of the length from the nose, and of the height. */
const SHAPES: Record<
  Vehicle['shape'],
  { readonly body: readonly Point[]; readonly glass: readonly Point[] }
> = {
  hatch: {
    body: [
      [0, 0.16],
      [0, 0.45],
      [0.05, 0.54],
      [0.27, 0.62],
      [0.45, 0.98],
      [0.84, 0.99],
      [0.97, 0.63],
      [1, 0.5],
      [1, 0.16],
    ],
    glass: [
      [0.33, 0.62],
      [0.47, 0.9],
      [0.82, 0.9],
      [0.92, 0.62],
    ],
  },
  saloon: {
    body: [
      [0, 0.17],
      [0, 0.45],
      [0.05, 0.54],
      [0.28, 0.61],
      [0.45, 0.98],
      [0.68, 0.98],
      [0.84, 0.63],
      [0.99, 0.59],
      [1, 0.17],
    ],
    glass: [
      [0.34, 0.61],
      [0.47, 0.9],
      [0.67, 0.9],
      [0.79, 0.61],
    ],
  },
  suv: {
    body: [
      [0, 0.2],
      [0, 0.52],
      [0.04, 0.6],
      [0.26, 0.65],
      [0.41, 0.98],
      [0.94, 0.98],
      [0.99, 0.6],
      [1, 0.2],
    ],
    glass: [
      [0.32, 0.65],
      [0.43, 0.91],
      [0.91, 0.91],
      [0.95, 0.65],
    ],
  },
  minibus: {
    body: [
      [0, 0.14],
      [0, 0.4],
      [0.05, 0.5],
      [0.12, 0.54],
      [0.25, 0.98],
      [0.98, 0.99],
      [1, 0.5],
      [1, 0.14],
    ],
    glass: [
      [0.17, 0.55],
      [0.27, 0.9],
      [0.95, 0.9],
      [0.96, 0.55],
    ],
  },
  van: {
    body: [
      [0, 0.14],
      [0, 0.4],
      [0.05, 0.48],
      [0.14, 0.54],
      [0.28, 0.97],
      [1, 0.99],
      [1, 0.14],
    ],
    glass: [
      [0.19, 0.55],
      [0.29, 0.88],
      [0.44, 0.88],
      [0.44, 0.55],
    ],
  },
  pickup: {
    body: [
      [0, 0.22],
      [0, 0.5],
      [0.04, 0.58],
      [0.26, 0.63],
      [0.4, 0.98],
      [0.6, 0.98],
      [0.64, 0.61],
      [1, 0.61],
      [1, 0.22],
    ],
    glass: [
      [0.31, 0.63],
      [0.42, 0.9],
      [0.58, 0.9],
      [0.6, 0.63],
    ],
  },
  lorry: {
    body: [
      [0, 0.14],
      [0, 0.48],
      [0.03, 0.8],
      [0.27, 0.82],
      [0.29, 0.3],
      [0.3, 0.3],
      [0.3, 0.98],
      [1, 0.98],
      [1, 0.27],
      [0.3, 0.27],
      [0.29, 0.14],
    ],
    glass: [
      [0.02, 0.5],
      [0.05, 0.75],
      [0.2, 0.75],
      [0.2, 0.5],
    ],
  },
};

/** The car from its side, to scale: a lorry looks as long as it is. */
@Component({
  selector: 'cr-car',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg viewBox="0 0 7.2 3" aria-hidden="true" focusable="false">
      <path class="ground" d="M0 2.92H7.2" />
      <path class="body" [class.old]="vehicle().old" [attr.d]="car().body" />
      <path class="glass" [attr.d]="car().glass" />
      @for (x of car().wheels; track x) {
        <circle
          class="tyre"
          [attr.cx]="x"
          [attr.cy]="car().hub"
          [attr.r]="car().r"
        />
        <circle
          class="rim"
          [attr.cx]="x"
          [attr.cy]="car().hub"
          [attr.r]="car().r * 0.5"
        />
      }
    </svg>
  `,
  styleUrl: './car-picture.scss',
})
export class CarPicture {
  readonly vehicle = input.required<Vehicle>();

  protected readonly car = computed(() => {
    const { shape, length, height, wheelbase, rearOverhang, wheelRadius } =
      this.vehicle();
    const left = (7.2 - length) / 2;
    const draw = (points: readonly Point[]): string =>
      `M${points
        .map(
          ([x, up]) =>
            `${(left + x * length).toFixed(2)} ${(2.9 - up * height).toFixed(2)}`,
        )
        .join('L')}Z`;
    const rear = left + length - rearOverhang;
    return {
      body: draw(SHAPES[shape].body),
      glass: draw(SHAPES[shape].glass),
      r: wheelRadius,
      hub: 2.9 - wheelRadius,
      wheels: [rear - wheelbase, rear],
    };
  });
}
