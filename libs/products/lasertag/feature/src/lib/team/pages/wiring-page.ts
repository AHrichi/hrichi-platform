import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import {
  type DeviceId,
  DEVICES,
  ledCurrentMa,
  WIRING,
  WIRE_COLORS,
  type WireUse,
} from '@ah/products/lasertag/domain/gear';
import { AhAlert, AhSegmentedControl } from '@ah/ui';
import { BarqI18n } from '../../i18n/barq-i18n';
import { TeamI18n } from '../team-i18n';

const ROW = 40;
const TOP = 24;

/** The board, its pins, and where each wire goes and why. */
@Component({
  selector: 'lt-wiring-page',
  imports: [AhAlert, AhSegmentedControl],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './wiring-page.html',
  styleUrls: [
    '../../screens/screen.scss',
    './pages.scss',
    './wiring-page.scss',
  ],
})
export class WiringPage {
  protected readonly i18n = inject(BarqI18n);
  protected readonly team = inject(TeamI18n);

  protected readonly device = signal<DeviceId>('blaster');
  protected readonly chosen = signal<WireUse | null>(null);
  protected readonly volts = signal(3.7);

  protected readonly devices = computed(() =>
    DEVICES.map((d) => ({ value: d, label: this.team.t().devices[d] })),
  );
  protected readonly wires = computed(() =>
    WIRING[this.device()].map((wire, i) => ({
      ...wire,
      name: this.team.t().wiring.uses[wire.use][0],
      why: this.team.t().wiring.uses[wire.use][1],
      paint: WIRE_COLORS[wire.color],
      y: TOP + i * ROW + ROW / 2,
    })),
  );
  protected readonly height = computed(
    () => TOP * 2 + this.wires().length * ROW,
  );
  protected readonly about = computed(
    () => this.wires().find((w) => w.use === this.chosen()) ?? null,
  );
  /** 15 Ω is the resistor in the parts list. */
  protected readonly current = computed(() =>
    Math.round(ledCurrentMa(this.volts(), 15)),
  );

  protected pick(device: DeviceId): void {
    this.device.set(device);
    this.chosen.set(null);
  }
}
