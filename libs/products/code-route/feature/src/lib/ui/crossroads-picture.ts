import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
} from '@angular/core';
import type {
  CarColour,
  Movement,
  ScenarioCar,
  Side,
} from '@ah/products/code-route/domain';
import { RouteI18n } from '../i18n/route-i18n';
import { SignPicture } from './sign-picture';

export type CrossroadsLayout = 'crossroads' | 'roundabout' | 'track';

/** How far each arm is turned from the one at the bottom, clockwise. */
const TURN: Record<Side, number> = {
  south: 0,
  west: 90,
  north: 180,
  east: 270,
};

/**
 * Where each movement goes, for a car coming from the bottom on the right
 * of its road. The picture is 200 units wide with the middle at 100, 100.
 */
const WAY: Record<Movement, string> = {
  straight: 'M113 138V48',
  right: 'M113 138V122Q113 113 122 113H152',
  left: 'M113 138V104Q113 87 96 87H48',
};
const ROUND_WAY: Record<Movement, string> = {
  straight: 'M113 146Q135 130 135 100Q135 70 113 48',
  right: 'M113 146Q120 124 152 113',
  left: 'M113 146Q137 128 135 98Q130 64 98 65Q72 68 48 87',
};

/** The same for a car that is on the ring already. */
const RING_WAY: Record<Movement, string> = {
  straight: 'M130 117Q136 108 135 100Q135 70 113 48',
  right: 'M130 117Q138 113 152 113',
  left: 'M130 117Q137 108 135 98Q130 64 98 65Q72 68 48 87',
};

/** A crossroads from above: the cars, their signs, and where they go. */
@Component({
  selector: 'cr-crossroads',
  imports: [SignPicture],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './crossroads-picture.html',
  styleUrl: './crossroads-picture.scss',
})
export class CrossroadsPicture {
  protected readonly i18n = inject(RouteI18n);
  readonly cars = input.required<readonly ScenarioCar[]>();
  readonly layout = input<CrossroadsLayout>('crossroads');
  /** The place of each car that has its place, by its id. */
  readonly places = input<Readonly<Record<string, number>>>({});
  /** The cars can be picked. */
  readonly live = input(false);
  readonly picked = output<string>();

  protected readonly drawn = computed(() =>
    this.cars().map((car) => {
      const angle = TURN[car.from];
      const onRing = car.control === 'in-roundabout';
      const way = onRing
        ? RING_WAY
        : this.layout() === 'roundabout'
          ? ROUND_WAY
          : WAY;
      return {
        car,
        angle,
        place: `rotate(${angle} 100 100)`,
        way: way[car.movement],
        name: this.nameOf(car),
        body: onRing ? 'translate(124 124) rotate(45)' : 'translate(113 163)',
        light: car.light ?? (car.control === 'red' ? 'red' : null),
        spot: onRing
          ? this.spotOf(car.from, 124, 124)
          : this.spotOf(car.from, 113, 163),
        sign: this.spotOf(car.from, 146, 150),
        at: this.places()[car.id],
      };
    }),
  );

  /** A point given for the bottom arm, turned to another, as a share. */
  private spotOf(from: Side, x: number, y: number) {
    const angle = (TURN[from] * Math.PI) / 180;
    const [dx, dy] = [x - 100, y - 100];
    return {
      x: (100 + dx * Math.cos(angle) - dy * Math.sin(angle)) / 2,
      y: (100 + dx * Math.sin(angle) + dy * Math.cos(angle)) / 2,
    };
  }

  nameOf(car: {
    readonly colour: CarColour;
    readonly from: Side;
    readonly movement: Movement;
  }): string {
    const t = this.i18n.t().crossroads;
    return `${t.car(t.colours[car.colour], t.ways[car.movement])}, ${t.comesFrom(t.from[car.from])}`;
  }
}
