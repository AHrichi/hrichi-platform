import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';
import {
  bodyBox,
  type Box,
  type DriveFrame,
  fullWidth,
  LINE_BEFORE,
  obstacleBox,
  SIDE_HALF_WIDTH,
  type Vehicle,
  type World,
} from '@ah/products/code-route/domain';

const round = (value: number): number => Math.round(value * 100) / 100;
const spot = (box: { x: number; y: number; heading: number }): string =>
  `translate(${round(box.x)} ${round(box.y)}) rotate(${round((box.heading * 180) / Math.PI)})`;

/** The road from straight above, the way ahead always up. */
@Component({
  selector: 'cr-road-map',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './road-map.html',
  styleUrl: './road-map.scss',
})
export class RoadMap {
  readonly world = input.required<World>();
  readonly vehicle = input.required<Vehicle>();
  readonly frame = input.required<DriveFrame>();
  /** Its name, where it is the only picture of the road. */
  readonly label = input('');

  /** Metres it must show at least, for what is asked about. */
  readonly reach = input(0);

  /** Metres on each side, more at speed: that is what must be seen. */
  protected readonly view = computed(() => {
    const { car } = this.frame();
    // On its own it has to show as far as a driver needs to stop.
    const pace = Math.abs(car.speed) * (this.label() ? 2.2 : 1);
    const half = Math.max(
      Math.max(12, this.vehicle().length + 6) + pace,
      this.reach(),
      this.label() ? this.sideways() : 0,
    );
    return `${round(-half * 0.8)} ${round(-half * 1.25)} ${round(half * 1.6)} ${round(half * 1.8)}`;
  });
  /** Coming up to a side road the map widens, to show who is on it. */
  private sideways(): number {
    const { s } = this.frame().place;
    const next = this.world().junctions.find((j) => j.s > s - 2);
    if (!next) return 0;
    return 58 * Math.max(0, Math.min(1, (50 - (next.s - s)) / 30));
  }
  protected readonly place = computed(() => {
    const { x, y, heading } = this.frame().car;
    return `rotate(${round((heading * 180) / Math.PI - 90)}) scale(1 -1) translate(${round(-x)} ${round(-y)})`;
  });

  protected readonly road = computed(() => {
    const { road } = this.world();
    const from = -60;
    const to = road.length + 90;
    const edge = (d: number): string[] => {
      const points: string[] = [];
      for (let s = from; s <= to; s += 4) {
        const at = road.at(s, d);
        points.push(`${round(at.x)} ${round(at.y)}`);
      }
      return points;
    };
    const half = road.halfWidth;
    return {
      body: `M${[...edge(half), ...edge(-half).reverse()].join('L')}Z`,
      middle: this.world().twoWay ? `M${edge(0).join('L')}` : null,
    };
  });

  private across(s: number, along: number, from: number, to: number): Box {
    const at = this.world().road.at(s, (from + to) / 2);
    return { ...at, length: along, width: to - from };
  }

  protected readonly sides = computed(() =>
    this.world().junctions.map((junction) => {
      const reach = 90;
      return this.across(junction.s, SIDE_HALF_WIDTH * 2, -reach, reach);
    }),
  );
  protected readonly lines = computed(() => {
    const { junctions, road, twoWay } = this.world();
    return junctions
      .filter((j) => j.control === 'stop' || j.control === 'yield')
      .map((j) => ({
        ...this.across(
          j.s - LINE_BEFORE,
          0.5,
          -road.halfWidth,
          twoWay ? 0 : road.halfWidth,
        ),
        dashed: j.control === 'yield',
      }));
  });
  protected readonly lights = computed(() => {
    const { lights, road, twoWay } = this.world();
    return lights.map((light) =>
      this.across(light.s, 0.6, -road.halfWidth, twoWay ? 0 : road.halfWidth),
    );
  });
  protected readonly crossings = computed(() => {
    const { crossings, road } = this.world();
    return crossings.map((s) =>
      this.across(s, 3, -road.halfWidth, road.halfWidth),
    );
  });
  protected readonly bay = computed(() => {
    const { bay, road } = this.world();
    if (!bay) return null;
    const at = road.at(bay.s, bay.d);
    return {
      ...at,
      heading: at.heading + bay.turn,
      length: bay.length,
      width: bay.width,
    };
  });
  protected readonly things = computed(() =>
    this.world().obstacles.map((thing) => ({
      ...obstacleBox(this.world(), thing),
      kind: thing.kind,
    })),
  );
  protected readonly body = computed(() => ({
    ...bodyBox(this.vehicle(), this.frame().car),
    mirrors: fullWidth(this.vehicle()),
  }));
  protected readonly spot = spot;
}
