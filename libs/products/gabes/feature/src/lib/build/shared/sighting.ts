import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  output,
  signal,
} from '@angular/core';
import {
  cameraElevation,
  cameraHeading,
  distanceFromEyeHeight,
  smooth,
  upVector,
} from '@ah/products/gabes/domain';
import { AhButton, AhNumberField } from '@ah/ui';
import { BuildI18n } from '../build-i18n';
import { PhoneCalibration } from './phone-calibration';
import { BuildIcon } from './build-icon';
import { CameraView } from './camera-view';

/** A distance read through the camera, and where the camera looked. */
export interface Sighting {
  readonly distanceM: number;
  /** How far off it may be, m. */
  readonly errorM: number;
  /** Compass direction the camera looked, or null with no compass. */
  readonly headingDeg: number | null;
}

type Sensors = 'off' | 'on' | 'denied' | 'none';

interface OrientationPermission {
  requestPermission?: () => Promise<'granted' | 'denied'>;
}

/** What a phone's tilt sensor and a steady hand are good to. */
const ANGLE_ERROR_DEG = 1;
const EYE_KEY = 'gabes.build.eye';

function storedEye(): number | null {
  try {
    const v = Number(globalThis.localStorage?.getItem(EYE_KEY));
    return v >= 0.5 && v <= 2.5 ? v : null;
  } catch {
    return null;
  }
}

/** Averages compass readings as directions, so 359° and 1° give 0°. */
function smoothHeading(previous: number | null, next: number): number {
  if (previous === null) return next;
  const r = Math.PI / 180;
  const x = Math.cos(previous * r) * 0.8 + Math.cos(next * r) * 0.2;
  const y = Math.sin(previous * r) * 0.8 + Math.sin(next * r) * 0.2;
  return (((Math.atan2(y, x) / r) % 360) + 360) % 360;
}

/**
 * The camera as a range finder, as in LuxPath: with your eye height, the
 * angle down to a trunk's foot gives its distance, and the compass gives
 * the direction the camera looked. Works on level ground; the ± says how
 * sure it is.
 */
@Component({
  selector: 'ga-sighting',
  imports: [AhButton, AhNumberField, BuildIcon, CameraView],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let s = i18n.t().sighting;
    <ah-number-field
      [label]="s.eye"
      unit="m"
      [hint]="s.eyeHint"
      [errorText]="i18n.t().calc.notANumber"
      [value]="eye()"
      (valueChange)="setEye($event)"
    />
    <div class="actions">
      <button
        [ahButton]="open() ? 'secondary' : 'primary'"
        type="button"
        (click)="toggle()"
      >
        <ga-icon name="camera" />
        {{ open() ? s.stop : s.start }}
      </button>
    </div>
    @switch (sensors()) {
      @case ('denied') {
        <p class="problem" role="alert">{{ s.denied }}</p>
      }
      @case ('none') {
        <p class="problem" role="alert">{{ s.noSensor }}</p>
      }
    }
    @if (open()) {
      <p class="muted">{{ s.how }}</p>
      <ga-camera-view
        #cam
        class="sight"
        [class.off]="cam.state() === 'denied' || cam.state() === 'missing'"
      >
        <div class="cross" aria-hidden="true"></div>
        <div class="readout" aria-live="off">
          @if (live(); as l) {
            {{ i18n.n(l.distanceM, 1) }} m
          } @else {
            —
          }
          @let h = heading();
          @if (h !== null) {
            <small>{{ i18n.n(h, 0) }}°</small>
          }
        </div>
      </ga-camera-view>
      @if (eye() === null) {
        <p class="muted">{{ s.noEye }}</p>
      } @else if (!live()) {
        <p class="muted">{{ s.tooFlat }}</p>
      }
      @if (sensors() === 'on' && heading() === null) {
        <p class="muted">{{ s.noCompass }}</p>
      }
      <div class="actions">
        <button ahButton type="button" [disabled]="!live()" (click)="take()">
          {{ s.take }}
        </button>
      </div>
    }
  `,
  styles: `
    :host {
      display: grid;
      gap: var(--space-3);
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-2);
    }
    .muted,
    .problem {
      margin: 0;
      font-size: var(--font-size-200);
    }
    .muted {
      color: var(--color-text-muted);
    }
    .problem {
      color: var(--color-danger-default);
    }
    .sight {
      aspect-ratio: 3 / 4;
      max-block-size: 60dvh;
      border-radius: var(--radius-md);
    }
    @media (min-width: 48rem) {
      .sight {
        aspect-ratio: 4 / 3;
      }
    }
    .sight.off {
      display: none;
    }
    .cross {
      position: absolute;
      inset: 50% auto auto 50%;
      inline-size: 3.5rem;
      block-size: 3.5rem;
      translate: -50% -50%;
      background:
        linear-gradient(var(--color-neutral-0), var(--color-neutral-0)) center /
          2px 100% no-repeat,
        linear-gradient(var(--color-neutral-0), var(--color-neutral-0)) center /
          100% 2px no-repeat;
      filter: drop-shadow(0 0 2px var(--color-neutral-950));
      pointer-events: none;
    }
    .readout {
      position: absolute;
      inset-block-start: var(--space-3);
      inset-inline: 0;
      display: grid;
      color: var(--color-neutral-0);
      font-size: var(--font-size-500);
      font-variant-numeric: tabular-nums;
      font-weight: var(--font-weight-semibold);
      text-align: center;
      text-shadow: 0 1px 3px var(--color-neutral-950);
      direction: ltr;
    }
    .readout small {
      font-size: var(--font-size-300);
    }
  `,
})
export class SightingTool {
  readonly sighted = output<Sighting>();

  protected readonly i18n = inject(BuildI18n);
  protected readonly open = signal(false);
  protected readonly sensors = signal<Sensors>('off');
  protected readonly eye = signal<number | null>(storedEye());
  private readonly beta = signal<number | null>(null);
  private readonly gamma = signal<number | null>(null);
  private readonly rawHeading = signal<number | null>(null);
  private readonly cal = inject(PhoneCalibration);
  /** Where the camera looks, with this phone's compass correction. */
  protected readonly heading = computed(() => {
    const raw = this.rawHeading();
    return raw === null ? null : this.cal.heading(raw);
  });

  /** The angle the camera looks at, below the horizon negative. */
  private readonly elevation = computed(() => {
    const b = this.beta();
    const g = this.gamma();
    return b === null || g === null ? null : cameraElevation(upVector(b, g));
  });
  protected readonly live = computed(() => {
    const eye = this.eye();
    const e = this.elevation();
    return eye === null || e === null
      ? null
      : distanceFromEyeHeight(eye, e, ANGLE_ERROR_DEG);
  });

  private readonly onOrientation = (e: DeviceOrientationEvent) => {
    if (e.beta === null || e.gamma === null) return;
    this.beta.update((p) => smooth(p, e.beta as number));
    this.gamma.update((p) => smooth(p, e.gamma as number));
    const ios = (e as { webkitCompassHeading?: number }).webkitCompassHeading;
    let h: number | null = null;
    if (typeof ios === 'number' && Number.isFinite(ios)) h = ios;
    else if (e.absolute && e.alpha !== null) {
      h = cameraHeading(e.alpha, e.beta, e.gamma);
    }
    if (h !== null) this.rawHeading.update((p) => smoothHeading(p, h));
  };

  constructor() {
    inject(DestroyRef).onDestroy(() => this.stop());
  }

  protected setEye(value: number | null): void {
    this.eye.set(value);
    try {
      if (value === null) globalThis.localStorage?.removeItem(EYE_KEY);
      else globalThis.localStorage?.setItem(EYE_KEY, String(value));
    } catch {
      // Storage can be blocked; the eye height is then asked again.
    }
  }

  protected async toggle(): Promise<void> {
    if (this.open()) {
      this.open.set(false);
      return;
    }
    if (this.sensors() !== 'on') await this.start();
    if (this.sensors() === 'on') this.open.set(true);
  }

  protected take(): void {
    const l = this.live();
    if (!l) return;
    this.sighted.emit({
      distanceM: l.distanceM,
      errorM: l.errorM,
      headingDeg: this.heading(),
    });
  }

  private async start(): Promise<void> {
    if (typeof DeviceOrientationEvent === 'undefined') {
      this.sensors.set('none');
      return;
    }
    const ask = (DeviceOrientationEvent as unknown as OrientationPermission)
      .requestPermission;
    if (ask) {
      try {
        if ((await ask()) !== 'granted') {
          this.sensors.set('denied');
          return;
        }
      } catch {
        this.sensors.set('denied');
        return;
      }
    }
    window.addEventListener('deviceorientation', this.onOrientation);
    window.addEventListener(
      'deviceorientationabsolute',
      this.onOrientation as EventListener,
    );
    this.sensors.set('on');
  }

  private stop(): void {
    if (typeof window === 'undefined') return;
    window.removeEventListener('deviceorientation', this.onOrientation);
    window.removeEventListener(
      'deviceorientationabsolute',
      this.onOrientation as EventListener,
    );
  }
}
