import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  type MeetingView,
  type RsvpAnswer,
  TONES,
  type Tone,
} from '@ah/products/lasertag/domain';
import { AhAlert, AhButton, AhSegmentedControl } from '@ah/ui';
import { BarqI18n } from '../../i18n/barq-i18n';
import { BarqSession, problemOf } from '../../state/barq-session';
import { BoardLive } from '../../state/board-live';
import { type BoardTool, TacticBoard } from '../../ui/tactic-board';

/** The arena until the warehouse is measured (ADR-0033). */
const PLACEHOLDER_SIZE = { widthM: 30, lengthM: 20 };

/** A meeting: what it's about, who's coming, and the live tactic board. */
@Component({
  selector: 'lt-meeting-screen',
  imports: [AhAlert, AhButton, AhSegmentedControl, RouterLink, TacticBoard],
  providers: [BoardLive],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './meeting-screen.html',
  styleUrls: ['../screen.scss', './meeting-screen.scss'],
})
export class MeetingScreen {
  protected readonly i18n = inject(BarqI18n);
  protected readonly session = inject(BarqSession);
  protected readonly live = inject(BoardLive);

  private readonly id =
    inject(ActivatedRoute).snapshot.paramMap.get('id') ?? '';

  protected readonly meeting = signal<MeetingView | null>(null);
  protected readonly clanTag = signal<string | null>(null);
  protected readonly problem = signal<string | null>(null);
  protected readonly tool = signal<BoardTool>('marker');
  protected readonly tone = signal<Tone>('ally');
  protected readonly size = PLACEHOLDER_SIZE;

  protected readonly tools = computed(() => {
    const t = this.i18n.t().tactics.tools;
    return (['marker', 'arrow', 'zone'] as const).map((value) => ({
      value,
      label: t[value],
    }));
  });
  protected readonly tones = computed(() =>
    TONES.map((value) => ({
      value,
      label: this.i18n.t().tactics.tones[value],
    })),
  );
  protected readonly answers = computed(() => {
    const a = this.i18n.t().meetings.answers;
    return (['yes', 'maybe', 'no'] as const).map((value) => ({
      value,
      label: a[value],
    }));
  });
  protected readonly refusal = computed(() => {
    const problem = this.live.refused();
    if (!problem) return null;
    const t = this.i18n.t().tactics;
    if (problem === 'full') return t.full;
    if (
      problem === 'invalid' ||
      problem === 'busy' ||
      problem === 'duplicate' ||
      problem === 'missing'
    ) {
      return t.refused;
    }
    return this.i18n.error(problem);
  });

  constructor() {
    void this.load();
  }

  private async load(): Promise<void> {
    if (!this.session.player()) return;
    try {
      const api = await this.session.api();
      const meeting = await api.meeting(this.id);
      this.meeting.set(meeting);
      const mine = await api.myClan();
      this.clanTag.set(mine.clan?.id === meeting.clanId ? mine.clan.tag : null);
      await this.live.open(this.id);
    } catch (error) {
      this.problem.set(this.i18n.problem(problemOf(error)));
    }
  }

  protected reconnect(): void {
    void this.live.open(this.id);
  }

  protected async rsvp(answer: RsvpAnswer): Promise<void> {
    try {
      const api = await this.session.api();
      this.meeting.set(await api.rsvp(this.id, answer));
    } catch (error) {
      this.problem.set(this.i18n.problem(problemOf(error)));
    }
  }
}
