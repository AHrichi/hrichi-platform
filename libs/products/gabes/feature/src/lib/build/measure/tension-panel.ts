import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  ROPE_TYPES,
  type RopeConstruction,
  dominantFrequency,
  ropeWeightKgPerM,
  stringTension,
  tapFrequency,
} from '@ah/products/gabes/domain';
import { AhButton, AhNumberField, AhSegmentedControl } from '@ah/ui';
import { BuildI18n } from '../build-i18n';
import { BuildStore } from '../build-store';

type Method = 'tap' | 'sensor';
const RATE_HZ = 60;
const RECORD_S = 10;

interface MotionPermission {
  requestPermission?: () => Promise<'granted' | 'denied'>;
}

/**
 * A cable's tension from its swing (ADR-0037): count the swings with taps,
 * or hold the phone on the cable and let the motion sensor find them. An
 * estimate (T = 4 μ L² f²) to compare with a dynamometer.
 */
@Component({
  selector: 'ga-tension-panel',
  imports: [AhButton, AhNumberField, AhSegmentedControl, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './tension-panel.html',
  styleUrls: ['../build.scss'],
})
export class TensionPanel {
  protected readonly i18n = inject(BuildI18n);

  protected readonly span = signal<number | null>(null);
  protected readonly construction = signal<RopeConstruction>('6x19-iwrc');
  protected readonly ropes = ROPE_TYPES;
  protected readonly diameter = signal<number | null>(null);
  /** Typed from the reel's datasheet: wins over the estimate. */
  protected readonly typedKgPerM = signal<number | null>(null);
  protected readonly method = signal<Method>('tap');
  protected readonly taps = signal<readonly number[]>([]);
  protected readonly recording = signal(false);
  protected readonly left = signal(0);
  protected readonly sensorHz = signal<number | null>(null);
  protected readonly sensorFailed = signal(false);
  protected readonly dyno = signal<number | null>(null);
  private readonly store = inject(BuildStore);
  protected readonly elementId = signal('');
  protected readonly saved = signal(false);
  /** Elements with a cable: the ones a tension belongs to. */
  protected readonly lines = computed(() =>
    this.store
      .elements()
      .filter((e) => e.palmIds.length > 0 || e.fromId || e.toId),
  );

  private stop: (() => void) | null = null;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.stop?.());
  }

  protected readonly kgPerM = computed(() => {
    const typed = this.typedKgPerM();
    if (typed !== null && typed > 0) return { value: typed, estimate: false };
    const d = this.diameter();
    const w = d === null ? null : ropeWeightKgPerM(this.construction(), d);
    return w === null ? null : { value: w, estimate: true };
  });

  protected readonly hz = computed(() =>
    this.method() === 'tap' ? tapFrequency(this.taps()) : this.sensorHz(),
  );

  protected readonly tensionKn = computed(() => {
    const m = this.kgPerM();
    const L = this.span();
    const f = this.hz();
    if (!m || L === null || f === null) return null;
    return stringTension(m.value, L, f);
  });

  /** How far the estimate is from the dynamometer, %. */
  protected readonly offPct = computed(() => {
    const t = this.tensionKn();
    const d = this.dyno();
    return t !== null && d !== null && d > 0
      ? Math.round(((t - d) / d) * 100)
      : null;
  });

  protected methods() {
    const m = this.i18n.t().tension.methods;
    return (['tap', 'sensor'] as const).map((value) => ({
      value,
      label: m[value],
    }));
  }

  protected tap(): void {
    const now = performance.now();
    // A pause of more than 5 s starts a new count.
    const list = this.taps();
    const last = list[list.length - 1];
    this.taps.set(
      last !== undefined && now - last > 5000 ? [now] : [...list, now],
    );
  }

  protected resetTaps(): void {
    this.taps.set([]);
  }

  protected async record(): Promise<void> {
    const motion = globalThis.DeviceMotionEvent as
      (typeof DeviceMotionEvent & MotionPermission) | undefined;
    this.sensorFailed.set(false);
    this.sensorHz.set(null);
    if (!motion) {
      this.sensorFailed.set(true);
      return;
    }
    if (motion.requestPermission) {
      try {
        if ((await motion.requestPermission()) !== 'granted') {
          this.sensorFailed.set(true);
          return;
        }
      } catch {
        this.sensorFailed.set(true);
        return;
      }
    }
    const t: number[] = [];
    const axes: [number[], number[], number[]] = [[], [], []];
    const onMotion = (e: DeviceMotionEvent) => {
      const a =
        e.acceleration?.x !== null && e.acceleration?.x !== undefined
          ? e.acceleration
          : e.accelerationIncludingGravity;
      if (!a) return;
      t.push(performance.now());
      axes[0].push(a.x ?? 0);
      axes[1].push(a.y ?? 0);
      axes[2].push(a.z ?? 0);
    };
    globalThis.addEventListener('devicemotion', onMotion);
    this.recording.set(true);
    this.left.set(RECORD_S);
    const tick = setInterval(
      () => this.left.update((s) => Math.max(0, s - 1)),
      1000,
    );
    const done = setTimeout(() => finish(), RECORD_S * 1000);
    const finish = () => {
      globalThis.removeEventListener('devicemotion', onMotion);
      clearInterval(tick);
      clearTimeout(done);
      this.recording.set(false);
      this.stop = null;
      const hz = this.analyse(t, axes);
      if (hz === null) this.sensorFailed.set(true);
      else this.sensorHz.set(hz);
    };
    this.stop = finish;
  }

  /** The axis that moved most, evened out to RATE_HZ, then its swing. */
  private analyse(t: number[], axes: number[][]): number | null {
    if (t.length < RATE_HZ * 2) return null;
    const variance = (v: number[]) => {
      const m = v.reduce((a, b) => a + b, 0) / v.length;
      return v.reduce((a, b) => a + (b - m) ** 2, 0) / v.length;
    };
    const axis = axes.reduce((best, v) =>
      variance(v) > variance(best) ? v : best,
    );
    const even: number[] = [];
    const start = t[0];
    const end = t[t.length - 1];
    let j = 0;
    for (let ms = start; ms <= end; ms += 1000 / RATE_HZ) {
      while (j < t.length - 2 && t[j + 1] < ms) j++;
      const span = t[j + 1] - t[j] || 1;
      const k = Math.min(1, Math.max(0, (ms - t[j]) / span));
      even.push(axis[j] + (axis[j + 1] - axis[j]) * k);
    }
    return dominantFrequency(even, RATE_HZ);
  }

  /** Keeps the estimate on the element, with its swing, for its file. */
  protected async save(kn: number): Promise<void> {
    const id = this.elementId();
    if (!id) return;
    const dyno = this.dyno();
    await this.store.record('reading.saved', {
      id: crypto.randomUUID(),
      kind: 'tension',
      value: kn,
      value2: this.hz(),
      accuracy: null,
      palmId: null,
      elementId: id,
      label:
        dyno === null
          ? this.i18n.t().tension.estimateLabel
          : this.i18n.t().tension.withDyno(this.i18n.n(dyno, 1)),
      at: new Date().toISOString(),
    });
    this.saved.set(true);
  }
}
