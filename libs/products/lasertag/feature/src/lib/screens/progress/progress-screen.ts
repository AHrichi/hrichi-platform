import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  BADGES,
  type BadgeTier,
  type ProgressView,
} from '@ah/products/lasertag/domain';
import { AhAlert, AhButton, AhFlipCard, AhProgressBar } from '@ah/ui';
import { BarqI18n } from '../../i18n/barq-i18n';
import { BarqSession, problemOf } from '../../state/barq-session';
import { drawShareCard } from '../../ui/share-card';
import { sharePicture } from '../../ui/share-picture';

type Attribute = keyof ProgressView['card'];
const ATTRIBUTES: readonly Exclude<Attribute, 'overall'>[] = [
  'accuracy',
  'survival',
  'teamwork',
  'aggression',
  'objective',
];
type BadgeId = keyof ReturnType<BarqI18n['t']>['badges'];
type ChallengeId = keyof ReturnType<BarqI18n['t']>['challenges'];

/**
 * Level, the player card, this week's challenges and every badge: the
 * reasons to come back next week. Nothing here can be bought (ADR-0033).
 */
@Component({
  selector: 'lt-progress-screen',
  imports: [AhAlert, AhButton, AhFlipCard, AhProgressBar, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './progress-screen.html',
  styleUrls: ['../screen.scss', './progress-screen.scss'],
})
export class ProgressScreen {
  protected readonly i18n = inject(BarqI18n);
  protected readonly session = inject(BarqSession);

  protected readonly view = signal<ProgressView | null>(null);
  protected readonly problem = signal<string | null>(null);
  protected readonly shareNote = signal<string | null>(null);
  protected readonly attributes = ATTRIBUTES;

  protected readonly badges = computed(() => {
    const earned = new Map((this.view()?.badges ?? []).map((b) => [b.id, b]));
    return BADGES.map((rule) => ({
      id: rule.id as BadgeId,
      tier: rule.tier,
      earned: earned.get(rule.id) ?? null,
    }));
  });
  protected readonly earnedCount = computed(
    () => this.badges().filter((b) => b.earned).length,
  );

  constructor() {
    void this.load();
  }

  private async load(): Promise<void> {
    if (!this.session.player()) return;
    try {
      const api = await this.session.api();
      this.view.set(await api.progress());
    } catch (error) {
      this.problem.set(this.i18n.error(problemOf(error).code));
    }
  }

  protected badgeCopy(id: BadgeId) {
    return this.i18n.t().badges[id];
  }

  protected challenge(id: string, target: number): string {
    const write = this.i18n.t().challenges[id as ChallengeId];
    return write ? write(this.i18n.num(target)) : id;
  }

  protected themeName(id: string): string {
    const names = this.i18n.t().themes.names as Record<string, string>;
    return names[id] ?? id;
  }

  protected tier(tier: BadgeTier): string {
    return this.i18n.t().progress.tiers[tier];
  }

  /** A picture of the card, shared where the phone can, saved otherwise. */
  protected async share(): Promise<void> {
    const view = this.view();
    const player = this.session.player();
    if (!view || !player) return;
    const t = this.i18n.t();
    const handle = `@${player.handle}`;
    const blob = await drawShareCard({
      handle,
      level: t.progress.level(this.i18n.num(view.level)),
      overall: this.i18n.num(view.card.overall),
      overallLabel: t.progress.attributes.overall,
      attributes: ATTRIBUTES.map((a) => ({
        label: t.progress.attributes[a],
        value: this.i18n.num(view.card[a]),
      })),
      badges: t.progress.earned(
        this.i18n.num(this.earnedCount()),
        this.i18n.num(BADGES.length),
      ),
      rtl: this.i18n.isRtl(),
    });
    if (!blob) return;
    const how = await sharePicture(blob, 'barq-card.png', {
      title: t.progress.shareTitle(handle),
      text: t.progress.shareText(
        this.i18n.num(view.level),
        this.i18n.num(view.card.overall),
      ),
    });
    if (how === 'saved') this.shareNote.set(t.progress.shared);
  }
}
