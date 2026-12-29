import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
} from '@angular/core';
import {
  BOILING,
  type DriveFrame,
  HOT,
  KMH,
  revBand,
  type Vehicle,
} from '@ah/products/code-route/domain';
import { RouteI18n } from '../i18n/route-i18n';
import { CrIcon, type IconName } from '../ui/icon';

/** The rev counter's half moon, in viewBox units. */
const R = 46;
const point = (share: number): string => {
  const angle = Math.PI * (1 + Math.min(1, Math.max(0, share)));
  return `${(60 + R * Math.cos(angle)).toFixed(2)} ${(58 + R * Math.sin(angle)).toFixed(2)}`;
};
const arc = (from: number, to: number): string =>
  `M${point(from)}A${R} ${R} 0 0 1 ${point(to)}`;

interface Lamp {
  readonly icon: IconName;
  readonly text: string;
  readonly alarm: boolean;
}

/** The car's own instruments: revs with their green band, speed, gear. */
@Component({
  selector: 'cr-dashboard',
  imports: [CrIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.scss',
})
export class Dashboard {
  protected readonly i18n = inject(RouteI18n);
  readonly vehicle = input.required<Vehicle>();
  readonly frame = input.required<DriveFrame>();
  /** The band is the answer when the question is which gear. */
  readonly showBand = input(true);

  protected readonly electric = computed(
    () => this.vehicle().fuel === 'electric',
  );
  protected readonly speed = computed(() =>
    Math.round(Math.abs(this.frame().car.speed) * KMH),
  );
  protected readonly over = computed(
    () => this.speed() > this.frame().limit + 3,
  );
  protected readonly face = computed(() => {
    const vehicle = this.vehicle();
    const top = vehicle.redline * 1.12;
    const band = revBand(vehicle, Math.round(this.frame().slope * 50) / 50);
    return {
      track: arc(0, 1),
      band: arc(band.low / top, band.high / top),
      red: arc(vehicle.redline / top, 1),
      top,
    };
  });
  protected readonly needle = computed(
    () => Math.min(1, this.frame().car.rpm / this.face().top) * 180 - 90,
  );
  protected readonly revs = computed(() =>
    this.i18n.fact({ value: this.frame().car.rpm, unit: 'rpm' }),
  );
  protected readonly gear = computed(() => {
    const { car } = this.frame();
    if (car.gear === 0) return 'N';
    if (car.gear < 0) return 'R';
    return this.vehicle().gearbox === 'automatic' ? 'D' : String(car.gear);
  });
  protected readonly gearName = computed(() => {
    const t = this.i18n.t().play;
    const gear = this.gear();
    return gear === 'N'
      ? t.neutral
      : gear === 'R'
        ? t.reverse
        : gear === 'D'
          ? t.drive
          : `${t.gear} ${gear}`;
  });

  protected readonly lamps = computed<readonly Lamp[]>(() => {
    const t = this.i18n.t().play;
    const { car, controls } = this.frame();
    const lamps: (Lamp | false)[] = [
      !car.running && { icon: 'engine', text: t.engineOff, alarm: true },
      controls.handbrake && { icon: 'brake', text: t.handbrake, alarm: true },
      car.coolant > HOT && {
        icon: 'heat',
        text: t.hot,
        alarm: car.coolant > (HOT + BOILING) / 2,
      },
      car.brakeHeat > 260 && { icon: 'brake', text: t.brakesHot, alarm: true },
      car.battery < 0.35 && {
        icon: 'battery',
        text: t.batteryLow,
        alarm: true,
      },
    ];
    return lamps.filter((lamp): lamp is Lamp => lamp !== false);
  });
  protected readonly behind = computed(() => {
    const { seconds } = this.frame();
    return seconds < 6
      ? this.i18n.t().play.behind(this.i18n.fact({ value: seconds, unit: 's' }))
      : null;
  });
}
