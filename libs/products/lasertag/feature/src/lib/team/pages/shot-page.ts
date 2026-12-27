import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  signal,
} from '@angular/core';
import { PLAYABLE_WEAPONS, type WeaponId } from '@ah/products/lasertag/domain';
import {
  decodeShot,
  encodeShot,
  IR,
  reportLine,
} from '@ah/products/lasertag/domain/gear';
import { AhAlert, AhButton, AhSegmentedControl, AhStepper } from '@ah/ui';
import { BarqI18n } from '../../i18n/barq-i18n';
import { TeamI18n } from '../team-i18n';

const STAGE_MS = 1800;
/** How the 16 flashes are shared out (see `encodeShot`). */
const FIELDS = [
  { id: 'unit', bits: 7 },
  { id: 'weapon', bits: 3 },
  { id: 'seq', bits: 2 },
  { id: 'check', bits: 4 },
] as const;

/**
 * One shot from the trigger to the score, on the same code the firmware
 * uses: change who fires, watch it travel, damage a flash and see it refused.
 */
@Component({
  selector: 'lt-shot-page',
  imports: [AhAlert, AhButton, AhSegmentedControl, AhStepper],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './shot-page.html',
  styleUrls: ['../../screens/screen.scss', './pages.scss', './shot-page.scss'],
})
export class ShotPage {
  protected readonly i18n = inject(BarqI18n);
  protected readonly team = inject(TeamI18n);

  protected readonly unit = signal(7);
  protected readonly weapon = signal<WeaponId>('rifle');
  private readonly seq = signal(1);
  /** The flashes someone damaged, by place from the first. */
  protected readonly damaged = signal<ReadonlySet<number>>(new Set());
  /** Where the shot is on its way; -1 before the first. */
  protected readonly stage = signal(-1);
  private timer: ReturnType<typeof setTimeout> | null = null;

  protected readonly weapons = computed(() =>
    PLAYABLE_WEAPONS.map((w) => ({
      value: w,
      label: this.i18n.t().weapons[w],
    })),
  );
  private readonly word = computed(() => {
    const sent = encodeShot({
      unit: this.unit(),
      weapon: this.weapon(),
      seq: this.seq(),
    });
    let word = sent;
    for (const place of this.damaged()) word ^= 1 << (IR.bits - 1 - place);
    return word;
  });
  protected readonly fields = computed(() => {
    let place = 0;
    return FIELDS.map((field) => ({
      id: field.id,
      flashes: Array.from({ length: field.bits }, () => {
        const at = place++;
        return {
          at,
          one: ((this.word() >> (IR.bits - 1 - at)) & 1) === 1,
          bad: this.damaged().has(at),
        };
      }),
    }));
  });
  protected readonly read = computed(() => decodeShot(this.word()));
  /** Where a damaged shot stops: at the vest's own check. */
  private readonly last = computed(() =>
    this.read() ? this.team.t().shot.stages.length - 1 : 3,
  );
  protected readonly line = computed(() =>
    reportLine({
      type: 'hit',
      unit: this.unit() === 5 ? 6 : 5,
      shooter: this.unit(),
      weapon: this.weapon(),
      zone: 'front',
      seq: this.seq(),
    }),
  );

  constructor() {
    inject(DestroyRef).onDestroy(() => this.stop());
  }

  protected toggle(at: number): void {
    this.damaged.update((all) => {
      const next = new Set(all);
      if (!next.delete(at)) next.add(at);
      return next;
    });
  }

  protected repair(): void {
    this.damaged.set(new Set());
  }

  protected fire(): void {
    this.stop();
    this.seq.update((n) => (n + 1) & 3);
    this.stage.set(0);
    this.wait();
  }

  private wait(): void {
    this.timer = setTimeout(() => {
      if (this.stage() >= this.last()) return;
      this.stage.update((s) => s + 1);
      this.wait();
    }, STAGE_MS);
  }

  private stop(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }
}
