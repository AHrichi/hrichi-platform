import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  signal,
} from '@angular/core';
import type { UnitKind } from '@ah/products/lasertag/domain/gear';
import { AhAlert, AhButton, AhStepper } from '@ah/ui';
import { BarqI18n } from '../../i18n/barq-i18n';
import { GearLink } from '../../state/gear-link';
import { kept } from '../kept';
import { TeamI18n } from '../team-i18n';

interface RangeResult {
  readonly metres: number;
  readonly shots: number;
  readonly hits: number;
}

function readResults(stored: unknown): readonly RangeResult[] {
  if (!Array.isArray(stored)) return [];
  return stored.filter(
    (r): r is RangeResult =>
      [r?.metres, r?.shots, r?.hits].every((n) => Number.isFinite(n)) &&
      r.shots > 0,
  );
}

/** A kit that hasn't spoken for this long is off or out of reach. */
const QUIET_MS = 6000;
const PRETEND_KITS = [1, 2, 3, 4];

/** Connects the gateway, shows every kit that is on, measures the range. */
@Component({
  selector: 'lt-gear-test-page',
  imports: [AhAlert, AhButton, AhStepper],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './test-page.html',
  styleUrls: ['../../screens/screen.scss', './pages.scss', './test-page.scss'],
})
export class GearTestPage {
  protected readonly i18n = inject(BarqI18n);
  protected readonly team = inject(TeamI18n);
  protected readonly link = inject(GearLink);

  private readonly now = signal(Date.now());
  protected readonly units = computed(() => {
    const t = this.team.t().devices;
    return this.link.units().map((u) => ({
      ...u,
      key: `${u.kind}${u.unit}`,
      name: `${t[u.kind]} ${this.i18n.num(u.unit)}`,
      quiet: this.now() - u.at > QUIET_MS,
    }));
  });

  protected readonly shooter = signal(1);
  protected readonly target = signal(2);
  protected readonly metres = signal(5);
  protected readonly counting = signal(false);
  protected readonly shots = signal(0);
  protected readonly hits = signal(0);
  private readonly store = kept('range', readResults);
  protected readonly results = this.store.value.asReadonly();
  private unlisten: (() => void) | null = null;
  private pretender: ReturnType<typeof setInterval> | null = null;

  constructor() {
    const clock = setInterval(() => this.now.set(Date.now()), 1000);
    inject(DestroyRef).onDestroy(() => {
      clearInterval(clock);
      this.stop();
    });
  }

  protected pretend(): void {
    void this.link.connectPretend(PRETEND_KITS);
  }

  protected test(kind: UnitKind, unit: number): void {
    this.link.send({ type: 'test', kind, unit });
  }

  /** Lets one blaster fire at one vest, and counts both sides. */
  protected start(): void {
    this.stop();
    const [shooter, target] = [this.shooter(), this.target()];
    this.shots.set(0);
    this.hits.set(0);
    let last = -1;
    this.unlisten = this.link.listen((r) => {
      if (r.type === 'shot' && r.unit === shooter) {
        this.shots.update((n) => n + 1);
      }
      // One shot reaches several sensors: count each shot number once.
      if (r.type === 'hit' && r.unit === target && r.shooter === shooter) {
        if (r.seq !== last) this.hits.update((n) => n + 1);
        last = r.seq;
      }
    });
    for (const [unit, team] of [
      [shooter, 'red'],
      [target, 'blue'],
    ] as const) {
      this.link.send({
        type: 'set',
        unit,
        team,
        weapon: 'rifle',
        state: 'ready',
      });
    }
    this.link.send({ type: 'match', on: true });
    this.counting.set(true);
    if (this.link.pretend()) this.pretendToFire(shooter, target);
  }

  /** A made-up result: the farther, the fewer hits. */
  private pretendToFire(shooter: number, target: number): void {
    const chance = Math.max(0, Math.min(1, 1.25 - this.metres() / 40));
    let seq = 0;
    this.pretender = setInterval(() => {
      if (this.shots() >= 20) {
        this.stop();
        return;
      }
      seq = (seq + 1) & 3;
      const shot = { weapon: 'rifle', seq } as const;
      this.link.report({ type: 'shot', unit: shooter, ...shot });
      if (Math.random() < chance) {
        this.link.report({
          type: 'hit',
          unit: target,
          shooter,
          zone: 'front',
          ...shot,
        });
      }
    }, 150);
  }

  protected stop(): void {
    if (this.pretender) clearInterval(this.pretender);
    this.pretender = null;
    this.unlisten?.();
    this.unlisten = null;
    if (!this.counting()) return;
    this.counting.set(false);
    this.link.send({ type: 'match', on: false });
  }

  protected keep(): void {
    this.store.save(
      [
        ...this.results(),
        { metres: this.metres(), shots: this.shots(), hits: this.hits() },
      ]
        .sort((a, b) => a.metres - b.metres)
        .slice(-30),
    );
    this.shots.set(0);
    this.hits.set(0);
  }

  protected clear(): void {
    this.store.save([]);
  }

  protected percent(r: RangeResult): string {
    return this.i18n.num(
      Math.round((Math.min(r.hits, r.shots) / r.shots) * 100),
    );
  }
}
