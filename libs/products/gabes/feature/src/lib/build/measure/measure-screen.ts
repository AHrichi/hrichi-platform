import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  signal,
} from '@angular/core';
import {
  bearingDeg,
  cameraElevation,
  compassCorrection,
  compassPoint,
  distanceFromEyeHeight,
  distanceM,
  edgeElevation,
  flipCalibration,
  gpsLineErrorDeg,
  headingMean,
  headingOf,
  heightFromAngles,
  type LatLon,
  leanFromVertical,
  levelAngles,
  MAX_REFERENCE_ERROR_DEG,
  MAX_SPREAD_DEG,
  shadowBearing,
  SHADOW_SUN,
  smooth,
  spanFromSightings,
  spread,
  sunPosition,
  type Up,
  upVector,
} from '@ah/products/gabes/domain';
import {
  AhBubbleLevel,
  AhButton,
  AhNumberField,
  AhSegmentedControl,
  AhFoldSection,
} from '@ah/ui';
import { BuildI18n } from '../build-i18n';
import { BuildStore } from '../build-store';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ArTape } from '../shared/ar-tape';
import { MeasureHowto } from '../shared/measure-howto';
import { TensionPanel } from './tension-panel';
import { BuildIcon } from '../shared/build-icon';
import { CameraView } from '../shared/camera-view';
import {
  type CompassReference,
  PhoneCalibration,
} from '../shared/phone-calibration';
import { type Sighting, SightingTool } from '../shared/sighting';
import { PageLead } from '../help/page-lead';

type Tab = 'level' | 'lean' | 'height' | 'compass' | 'tension' | 'gps';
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
/** A phone compass, steadied, is good to a few degrees. */
const COMPASS_ERROR_DEG = 3;
const EYE_KEY = 'gabes.build.eye';
/** Readings averaged for a calibration: about two seconds of them. */
const HEADINGS = 40;
/** A GPS position on the plan is good to about this, metres. */
const PALM_GPS_ERROR_M = 5;
/** Aiming the phone's edge by eye along a line, degrees. */
const AIM_ERROR_DEG = 1;
/** Where the sun is worked out from when no palm has a position yet. */
const GABES: LatLon = { lat: 33.88, lon: 10.1 };

/** What the compass is calibrated against, or why it can't be yet. */
type Reference =
  | { readonly ok: true; readonly trueDeg: number; readonly errorDeg: number }
  | {
      readonly ok: false;
      readonly why: 'sun-low' | 'sun-high' | 'pick-palms' | 'palms-close';
      readonly errorDeg?: number;
    };

function storedEye(): number | null {
  try {
    const v = Number(localStorage.getItem(EYE_KEY));
    return v >= 0.5 && v <= 2.5 ? v : null;
  } catch {
    return null;
  }
}

interface OrientationPermission {
  requestPermission?: () => Promise<'granted' | 'denied'>;
}

/**
 * The phone as a level, inclinometer, compass and range finder (ADR-0037).
 * Readings are notes for the build, not survey results.
 */
@Component({
  selector: 'ga-measure-screen',
  imports: [
    PageLead,
    AhFoldSection,
    AhBubbleLevel,
    AhButton,
    AhNumberField,
    AhSegmentedControl,
    ArTape,
    MeasureHowto,
    TensionPanel,
    RouterLink,
    BuildIcon,
    CameraView,
    SightingTool,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './measure-screen.html',
  styleUrls: ['../build.scss', './measure-screen.scss'],
})
export class MeasureScreen {
  protected readonly i18n = inject(BuildI18n);
  protected readonly store = inject(BuildStore);
  private readonly router = inject(Router);

  protected readonly tab = signal<Tab>('level');
  protected readonly sensors = signal<Sensors>('off');
  private readonly beta = signal<number | null>(null);
  private readonly gamma = signal<number | null>(null);
  private readonly recent = signal<readonly number[]>([]);
  /** The compass as the phone reads it, before the correction. */
  protected readonly rawHeading = signal<number | null>(null);
  private readonly rawHeadings = signal<readonly number[]>([]);
  protected readonly cal = inject(PhoneCalibration);
  /** The heading, corrected by this phone's saved calibration. */
  protected readonly heading = computed(() => {
    const raw = this.rawHeading();
    return raw === null ? null : this.cal.heading(raw);
  });
  protected readonly offset = computed(() => this.cal.levelOffset());

  protected readonly reference = signal<CompassReference>('sun');
  protected readonly fromPalm = signal('');
  protected readonly toPalm = signal('');
  protected readonly now = signal(Date.now());
  protected readonly placedPalms = computed(() =>
    this.store.palms().filter((p) => p.lat !== null && p.lon !== null),
  );
  /** Where the sun is now, from the park's position. */
  protected readonly sun = computed(() => {
    const p = this.placedPalms()[0];
    const at = p ? { lat: p.lat as number, lon: p.lon as number } : GABES;
    return sunPosition(new Date(this.now()), at.lat, at.lon);
  });
  protected readonly palmLine = computed(() => {
    const a = this.placedPalms().find((p) => p.id === this.fromPalm());
    const b = this.placedPalms().find((p) => p.id === this.toPalm());
    if (!a || !b || a.id === b.id) return null;
    const pa = { lat: a.lat as number, lon: a.lon as number };
    const pb = { lat: b.lat as number, lon: b.lon as number };
    const d = distanceM(pa, pb);
    return {
      bearing: bearingDeg(pa, pb),
      distance: d,
      errorDeg: gpsLineErrorDeg(d, PALM_GPS_ERROR_M, PALM_GPS_ERROR_M),
    };
  });
  protected readonly ref = computed<Reference>(() => {
    if (this.reference() === 'sun') {
      const { azimuthDeg, altitudeDeg } = this.sun();
      if (altitudeDeg < SHADOW_SUN.minDeg) return { ok: false, why: 'sun-low' };
      if (altitudeDeg > SHADOW_SUN.maxDeg)
        return { ok: false, why: 'sun-high' };
      // Half a degree for the sun's place, one for laying the phone along.
      return { ok: true, trueDeg: shadowBearing(azimuthDeg), errorDeg: 1.5 };
    }
    const line = this.palmLine();
    if (!line) return { ok: false, why: 'pick-palms' };
    if (line.errorDeg > MAX_REFERENCE_ERROR_DEG)
      return { ok: false, why: 'palms-close', errorDeg: line.errorDeg };
    return {
      ok: true,
      trueDeg: line.bearing,
      errorDeg: line.errorDeg + AIM_ERROR_DEG,
    };
  });
  /** The flip test's first reading, both ways. */
  protected readonly first = signal<{ along: number; across: number } | null>(
    null,
  );
  /**
   * Read face down: the screen is flat where the back has a camera bump.
   * Held once the phone lies still, so it can be read after picking it up.
   */
  protected readonly held = signal<{ along: number; across: number } | null>(
    null,
  );
  private buzzed = false;

  protected readonly distance = signal<number | null>(null);
  protected readonly eye = signal<number | null>(storedEye());
  /** Aiming through the camera, the cross on what's measured. */
  protected readonly sighting = signal(false);
  protected readonly top = signal<number | null>(null);
  protected readonly foot = signal<number | null>(null);

  /** The last two camera sightings, taken from the same spot. */
  protected readonly sightings = signal<readonly Sighting[]>([]);
  protected readonly span = computed(() => {
    const [a, b] = this.sightings();
    if (!a || !b || a.headingDeg === null || b.headingDeg === null) {
      return null;
    }
    return spanFromSightings(
      { ...a, headingDeg: a.headingDeg },
      { ...b, headingDeg: b.headingDeg },
      COMPASS_ERROR_DEG,
    );
  });

  protected readonly a = signal<Fix | null>(null);
  protected readonly b = signal<Fix | null>(null);
  protected readonly noGps = signal(false);

  /** The phone's height above the floor, from the AR session. */
  protected readonly phoneHeight = signal<number | null>(null);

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
    // Face down it rests on the flat screen: the bump's offset doesn't
    // apply, and seen from above the across tilt is mirrored.
    if (up.z < -0.5) return { along, across: -across, faceDown: true };
    return {
      along: along - this.offset(),
      across: across - this.cal.levelAcross(),
      faceDown: false,
    };
  });
  protected readonly lean = computed(() => {
    const up = this.up();
    return up ? leanFromVertical(up) : null;
  });
  /**
   * The angle to what's aimed at: along the camera's line of sight while
   * sighting, else along the phone's top edge (with the level's offset).
   */
  protected readonly elevation = computed(() => {
    const up = this.up();
    if (!up) return null;
    return this.sighting()
      ? cameraElevation(up)
      : edgeElevation(up) - this.offset();
  });
  /** No tape: the distance from the eye height and the foot's angle. */
  protected readonly fromEye = computed(() => {
    const eye = this.eye();
    const foot = this.foot();
    if (this.distance() !== null || eye === null || foot === null) return null;
    return distanceFromEyeHeight(eye, foot, ANGLE_ERROR_DEG);
  });
  protected readonly steady = computed(
    () => spread(this.recent()) < STEADY_DEG,
  );
  protected readonly height = computed(() => {
    const taped = this.distance();
    const eye = this.fromEye();
    const d = taped ?? eye?.distanceM ?? null;
    const top = this.top();
    const foot = this.foot();
    if (top === null || foot === null || d === null || !(d > 0)) return null;
    return heightFromAngles({
      distanceM: d,
      topDeg: top,
      footDeg: foot,
      angleErrorDeg: ANGLE_ERROR_DEG,
      distanceErrorM: taped === null ? (eye?.errorM ?? 0) : TAPE_ERROR_M,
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
    if (h !== null) {
      this.rawHeading.set(h);
      this.rawHeadings.update((r) => [...r, h].slice(-HEADINGS));
    }
  };

  constructor() {
    // Face down and still: keep the reading, and buzz so it's known.
    effect(() => {
      const l = this.level();
      if (!l?.faceDown) {
        this.buzzed = false;
        return;
      }
      if (!this.steady()) return;
      this.held.set({ along: l.along, across: l.across });
      if (!this.buzzed) {
        this.buzzed = true;
        globalThis.navigator?.vibrate?.(200);
      }
    });
    const clock = setInterval(() => this.now.set(Date.now()), 30_000);
    inject(DestroyRef).onDestroy(() => {
      clearInterval(clock);
      this.stop();
    });
    const tab = inject(ActivatedRoute).snapshot.queryParamMap.get('tab');
    if (
      tab === 'compass' ||
      tab === 'level' ||
      tab === 'lean' ||
      tab === 'tension'
    ) {
      this.tab.set(tab);
    }
    effect(() => {
      const eye = this.eye();
      try {
        if (eye === null) localStorage.removeItem(EYE_KEY);
        else localStorage.setItem(EYE_KEY, String(eye));
      } catch {
        // Storage can be blocked; the eye height is then asked again.
      }
    });
  }

  /** Opens the camera to aim with, starting the sensors if needed. */
  protected async toggleSighting(): Promise<void> {
    if (this.sighting()) {
      this.sighting.set(false);
      return;
    }
    if (this.sensors() !== 'on') await this.start();
    this.sighting.set(true);
  }

  /** An AR height: shown, and the eye height for the angle method too. */
  protected usePhoneHeight(m: number): void {
    this.phoneHeight.set(m);
    this.eye.set(m);
    this.message.set(this.i18n.t().measure.phoneHeightKept);
  }

  protected tabs() {
    const t = this.i18n.t().measure.tabs;
    return (
      ['level', 'lean', 'height', 'compass', 'tension', 'gps'] as const
    ).map((value) => ({ value, label: t[value] }));
  }

  protected referenceOptions() {
    const r = this.i18n.t().measure.cal.references;
    return (['sun', 'palms'] as const).map((value) => ({
      value,
      label: r[value],
    }));
  }

  protected value(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  protected selectTab(tab: Tab): void {
    this.tab.set(tab);
    if (tab !== 'height') this.sighting.set(false);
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
    if (up) this.first.set(levelAngles(up));
  }

  protected readTurned(): void {
    const up = this.up();
    const first = this.first();
    if (!up || first === null) return;
    // Measured from the raw tilt, then saved: every tool reads it. Both
    // ways: turned end for end, a true tilt changes sign and the phone's
    // own (a camera bump, the sensor) doesn't.
    const turned = levelAngles(up);
    this.cal.saveLevel(
      flipCalibration(first.along, turned.along).offset,
      flipCalibration(first.across, turned.across).offset,
    );
    this.first.set(null);
    this.message.set(this.i18n.t().measure.cal.levelSaved);
  }

  // ---- compass calibration: hold the phone along a known direction ----

  protected calibrateCompass(): void {
    const ref = this.ref();
    const c = this.i18n.t().measure.cal;
    this.now.set(Date.now());
    if (!ref.ok) return;
    const mean = headingMean(this.rawHeadings());
    if (!mean || this.rawHeadings().length < HEADINGS / 2) {
      this.message.set(c.noReadings);
      return;
    }
    if (mean.spreadDeg > MAX_SPREAD_DEG) {
      this.message.set(c.shaky(this.i18n.n(mean.spreadDeg, 0)));
      return;
    }
    const correctionDeg = compassCorrection(ref.trueDeg, mean.meanDeg);
    const errorDeg = ref.errorDeg + mean.spreadDeg / 2;
    this.cal.saveCompass({
      correctionDeg,
      errorDeg,
      reference: this.reference(),
    });
    this.message.set(
      c.compassSaved(this.signed(correctionDeg), this.i18n.n(errorDeg, 0)),
    );
  }

  protected signed(deg: number): string {
    const n = this.i18n.n(Math.abs(deg), 0);
    return deg < 0 ? `−${n}` : `+${n}`;
  }

  /** The corrected direction goes to the cable calculator, not typed. */
  protected toCableBearing(): void {
    const h = this.heading();
    if (h === null) return;
    void this.router.navigate(['/tools/calc'], {
      queryParams: { bearing: Math.round(h) % 360 },
    });
  }

  // ---- height ----

  protected aim(which: 'top' | 'foot'): void {
    const e = this.elevation();
    if (e === null) return;
    (which === 'top' ? this.top : this.foot).set(e);
  }

  // ---- distance ----

  protected addSighting(s: Sighting): void {
    this.sightings.update((list) => [...list, s].slice(-2));
  }

  /** The AR tape's distance becomes the taped distance for the height. */
  protected useTape(meters: number): void {
    this.distance.set(meters);
    this.message.set(this.i18n.t().measure.tapeUsed);
  }

  protected toCable(spanM: number): void {
    void this.router.navigate(['/tools/calc'], {
      queryParams: { span: Math.round(spanM * 10) / 10 },
    });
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
