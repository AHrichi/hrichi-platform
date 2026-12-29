import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  fact,
  FAULTS,
  fullWidth,
  revBand,
  type Vehicle,
  VEHICLES,
  vehicleOf,
} from '@ah/products/code-route/domain';
import { AhButton, AhSwitch, AhTag } from '@ah/ui';
import { RouteI18n } from '../i18n/route-i18n';
import { ProgressStore } from '../state/progress-store';
import { CarPicture } from '../ui/car-picture';
import { CrIcon } from '../ui/icon';

/** Every kind of car, and what can be wrong with one. */
@Component({
  selector: 'cr-garage-screen',
  imports: [AhButton, AhSwitch, AhTag, CarPicture, CrIcon, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './garage-screen.html',
  styleUrls: ['./screen.scss', './garage-screen.scss'],
})
export class GarageScreen {
  protected readonly i18n = inject(RouteI18n);
  protected readonly progress = inject(ProgressStore);
  protected readonly vehicle = this.progress.vehicle;

  protected readonly groups = computed(() => {
    const t = this.i18n.t().garage;
    return [
      { name: t.modern, cars: VEHICLES.filter((v) => !v.old) },
      { name: t.old, cars: VEHICLES.filter((v) => v.old) },
    ].map(({ name, cars }) => ({
      name,
      cars: cars.map((car) => ({ car, facts: this.factsOf(car) })),
    }));
  });
  protected readonly faults = computed(() =>
    FAULTS.map((id) => ({
      id,
      ...this.i18n.t().faults[id],
      on: this.vehicle().faults.includes(id),
    })),
  );
  protected readonly changed = computed(() => {
    const own = vehicleOf(this.vehicle().id).faults;
    const now = this.vehicle().faults;
    return own.length !== now.length || own.some((f) => !now.includes(f));
  });

  private factsOf(car: Vehicle): readonly string[] {
    const t = this.i18n.t();
    const band = revBand(car, 0);
    const manual = car.gearbox === 'manual';
    return [
      t.garage.size(
        t.units.m(this.i18n.num(car.length, 1)),
        t.units.m(this.i18n.num(fullWidth(car), 2)),
      ),
      [
        t.garage.fuel[car.fuel],
        manual
          ? `${t.garage.manual}, ${t.garage.gears(this.i18n.num(car.ratios.length))}`
          : t.garage.automatic,
      ].join(' · '),
      ...(manual
        ? [
            t.garage.changeUp(
              this.i18n.num(Math.round(band.low / 50) * 50),
              this.i18n.fact(fact(band.high, 'rpm')),
            ),
          ]
        : []),
    ];
  }
}
