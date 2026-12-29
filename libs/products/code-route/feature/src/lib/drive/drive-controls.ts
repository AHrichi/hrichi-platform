import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import type { DriveFrame, Vehicle } from '@ah/products/code-route/domain';
import { RouteI18n } from '../i18n/route-i18n';
import { CrIcon } from '../ui/icon';
import type { DriverInput, Pedal } from './driver-input';

/**
 * The wheel, the pedals and the gears for a thumb or a mouse. Where the
 * finger is on a pedal is how far down it goes, as with a foot. The keyboard
 * drives without them, so they stay out of the tab order's way.
 */
@Component({
  selector: 'cr-drive-controls',
  imports: [CrIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './drive-controls.html',
  styleUrl: './drive-controls.scss',
})
export class DriveControls {
  protected readonly i18n = inject(RouteI18n);
  readonly input = input.required<DriverInput>();
  readonly vehicle = input.required<Vehicle>();
  readonly frame = input.required<DriveFrame>();
  /** The clutch pedal looks after itself. */
  readonly easyClutch = input(false);
  /** After a press here the keys go back to driving. */
  readonly pressed = output();

  protected readonly steer = signal<number | null>(null);
  protected readonly automatic = computed(
    () => this.vehicle().gearbox === 'automatic',
  );
  protected readonly pedals = computed<readonly Pedal[]>(() =>
    this.automatic() || this.easyClutch()
      ? ['brake', 'gas']
      : ['clutch', 'brake', 'gas'],
  );
  protected readonly wheelTurn = computed(
    () =>
      `rotate(${Math.round((this.steer() ?? this.frame().controls.steer) * 120)}deg)`,
  );
  protected readonly gears = computed(() => {
    const t = this.i18n.t().play;
    return [
      { gear: -1, face: 'R', name: t.reverse },
      { gear: 0, face: 'N', name: t.neutral },
      { gear: 1, face: 'D', name: t.drive },
    ];
  });
  protected readonly gear = computed(() => this.frame().controls.gear);

  protected press(pedal: Pedal, event: PointerEvent): void {
    event.preventDefault();
    const element = event.currentTarget as HTMLElement;
    if (event.type === 'pointerdown') {
      element.setPointerCapture?.(event.pointerId);
    } else if (!element.hasPointerCapture?.(event.pointerId)) return;
    const { top, height } = element.getBoundingClientRect();
    const up = 1 - (event.clientY - top) / Math.max(1, height);
    // A little under the top edge is already the floor.
    this.input().touch[pedal] = Math.min(1, Math.max(0.12, up * 1.25));
  }
  protected release(pedal: Pedal): void {
    this.input().touch[pedal] = 0;
  }

  protected turn(event: PointerEvent): void {
    event.preventDefault();
    const element = event.currentTarget as HTMLElement;
    if (event.type === 'pointerdown') {
      element.setPointerCapture?.(event.pointerId);
    } else if (!element.hasPointerCapture?.(event.pointerId)) return;
    const { left, width } = element.getBoundingClientRect();
    const raw = ((event.clientX - left) / Math.max(1, width)) * 2 - 1;
    const share = Math.min(1, Math.max(-1, raw * 1.1));
    // Fine around the middle, where a road is driven.
    const wheel = Math.sign(share) * Math.abs(share) ** 1.8;
    this.steer.set(wheel);
    this.input().wheel = wheel;
  }
  protected letGo(): void {
    this.steer.set(null);
    this.input().wheel = null;
  }

  protected starter(on: boolean): void {
    this.input().starter = on;
    if (!on) this.pressed.emit();
  }
  protected choose(gear: number): void {
    this.input().choose(gear);
    this.pressed.emit();
  }
  protected shift(by: number): void {
    this.input().shift(by);
    this.pressed.emit();
  }
  protected handbrake(): void {
    const input = this.input();
    input.handbrake = !input.handbrake;
    this.pressed.emit();
  }
}
