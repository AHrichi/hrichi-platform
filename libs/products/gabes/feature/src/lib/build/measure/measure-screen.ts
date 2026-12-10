import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  signal,
} from '@angular/core';
import {
  bearingDeg,
  compassPoint,
  distanceM,
  edgeElevation,
  flipCalibration,
  headingOf,
  heightFromAngles,
  type LatLon,
  leanFromVertical,
  levelAngles,
  smooth,
  spread,
  type Up,
  upVector,
} from '@ah/products/gabes/domain';
import { AhBubbleLevel, AhButton, AhSegmentedControl } from '@ah/ui';
import { BuildI18n } from '../build-i18n';
import { BuildStore } from '../build-store';

type Tab = 'level' | 'lean' | 'height' | 'compass' | 'gps';
type Sensors = 'off' | 'on' | 'denied' | 'none';

interface Fix extends LatLon {
  readonly accuracyM: number;
}

/** How many recent readings decide whether the phone is held still. */
const WINDOW = 15;
/** Held still: the readings spread less than this, degrees. */
const STEADY_DEG = 0.2;
/** What a phone sensor and a hand are good to, for the height's ± only. */
const ANGLE_ERROR_DEG = 1;
const TAPE_ERROR_M = 0.05;

interface OrientationPermission {
  requestPermission?: () => Promise<'granted' | 'denied'>;
}

/**
 * The phone as a level, inclinometer, compass and range finder (ADR-0037).
 * Readings are notes for the build, not survey results.
 */
@Component({
  selector: 'ga-measure-screen',
  imports: [AhBubbleLevel, AhButton, AhSegmentedControl],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './measure-screen.html',
  styleUrl: '../build.scss',
})
export class MeasureScreen {
  protected readonly i18n = inject(BuildI18n);
  protected readonly store = inject(BuildStore);

  protected readonly tab = signal<Tab>('level');
  protected readonly sensors = signal<Sensors>('off');
  private readonly beta = signal<number | null>(null);
  private readonly gamma = signal<number | null>(null);
  private readonly recent = signal<readonly number[]>([]);
  protected readonly heading = signal<number | null>(null);
  protected readonly offset = signal(0);
  protected readonly first = signal<number | null>(null);

  protected readonly distance = signal('');
  protected readonly top = signal<number | null>(null);
  protected readonly foot = signal<number | null>(null);

  protected readonly a = signal<Fix | null>(null);
  protected readonly b = signal<Fix | null>(null);
  protected readonly noGps = signal(false);

  protected readonly palmId = signal('');
  protected readonly message = signal('');

  protected readonly up = computed<Up | null>(() => {
    const b = this.beta();
    const g = this.gamma();
    return b === null || g === null ? null : upVector(b, g);
  });
  protected readonly level = computed(() => {
    const up = this.up();
    if (!up) return null;
    const { along, across } = levelAngles(up);
    return { along: along - this.offset(), across };
  });
  protected readonly lean = computed(() => {
    const up = this.up();
    return up ? leanFromVertical(up) : null;
  });
  protected readonly elevation = computed(() => {
    const up = this.up();
    return up ? edgeElevation(up) - this.offset() : null;
  });
  protected readonly steady = computed(
    () => spread(this.recent()) < STEADY_DEG,
  );
  protected readonly height = computed(() => {
    const d = Number(this.distance().trim().replace(',', '.'));
    const top = this.top();
    const foot = this.foot();
    if (top === null || foot === null || !(d > 0)) return null;
    return heightFromAngles({
      distanceM: d,
      topDeg: top,
      footDeg: foot,
      angleErrorDeg: ANGLE_ERROR_DEG,
      distanceErrorM: TAPE_ERROR_M,
    });
  });
  protected readonly gps = computed(() => {
    const a = this.a();
    const b = this.b();
    if (!a || !b) return null;
    return {
      distance: distanceM(a, b),
      bearing: bearingDeg(a, b),
      accuracy: Math.max(a.accuracyM, b.accuracyM),
    };
  });

  private readonly onOrientation = (e: DeviceOrientationEvent) => {
    if (e.beta === null || e.gamma === null) return;
    this.beta.update((p) => smooth(p, e.beta as number));
    this.gamma.update((p) => smooth(p, e.gamma as number));
    const up = upVector(e.beta, e.gamma);
    this.recent.update((r) => [...r, levelAngles(up).along].slice(-WINDOW));
    const h = headingOf({
      webkitCompassHeading: (e as { webkitCompassHeading?: number })
        .webkitCompassHeading,
      alpha: e.alpha,
      absolute: e.absolute,
    });
    if (h !== null) this.heading.set(h);
  };

  constructor() {
    inject(DestroyRef).onDestroy(() => this.stop());
  }

  protected tabs() {
    const t = this.i18n.t().measure.tabs;
    return (['level', 'lean', 'height', 'compass', 'gps'] as const).map(
      (value) => ({ value, label: t[value] }),
    );
  }

  protected value(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  protected point(deg: number): string {
    return this.i18n.t().measure.points[compassPoint(deg)];
  }

  protected async start(): Promise<void> {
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
    window.removeEventListener('deviceorientation', this.onOrientation);
    window.removeEventListener(
      'deviceorientationabsolute',
      this.onOrientation as EventListener,
    );
  }

  // ---- calibration: read, turn end for end, read again ----

  protected readFirst(): void {
    const up = this.up();
    if (up) this.first.set(levelAngles(up).along);
  }

  protected readTurned(): void {
    const up = this.up();
    const first = this.first();
    if (!up || first === null) return;
    this.offset.set(flipCalibration(first, levelAngles(up).along).offset);
    this.first.set(null);
  }

  // ---- height ----

  protected aim(which: 'top' | 'foot'): void {
    const e = this.elevation();
    if (e === null) return;
    (which === 'top' ? this.top : this.foot).set(e);
  }

  // ---- GPS ----

  protected pin(which: 'a' | 'b'): void {
    this.noGps.set(false);
    if (!navigator.geolocation) {
      this.noGps.set(true);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (p) =>
        (which === 'a' ? this.a : this.b).set({
          lat: p.coords.latitude,
          lon: p.coords.longitude,
          accuracyM: p.coords.accuracy,
        }),
      () => this.noGps.set(true),
      { enableHighAccuracy: true, timeout: 30_000, maximumAge: 0 },
    );
  }

  // ---- saving a reading on a palm ----

  protected async save(what: 'lean' | 'height'): Promise<void> {
    const palm = this.store.state().palms.get(this.palmId());
    if (!palm) return;
    const round = (n: number) => Math.round(n * 10) / 10;
    if (what === 'lean') {
      const lean = this.lean();
      if (lean === null) return;
      await this.store.record('palm.saved', { ...palm, leanDeg: round(lean) });
    } else {
      const h = this.height();
      if (!h) return;
      await this.store.record('palm.saved', {
        ...palm,
        heightM: round(h.heightM),
      });
    }
    this.message.set(this.i18n.t().measure.savedReading);
  }
}
