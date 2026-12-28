import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  can,
  canSetRole,
  CLAN_ROLES,
  type ClanMemberView,
  type ClanRole,
  type ClanView,
  FIGHT_SLOTS_MAX,
  FIRST_VENUE_BOOKING,
  FIRST_VENUE_SLUG,
  type FightView,
  localDay,
  type SlotView,
  type MeetingView,
  type MessageView,
  type RsvpAnswer,
} from '@ah/products/lasertag/domain';
import {
  AhAlert,
  AhButton,
  AhSegmentedControl,
  AhStepper,
  AhTabs,
  type AhTabItem,
} from '@ah/ui';
import { BarqI18n } from '../../i18n/barq-i18n';
import { BarqSession, problemOf } from '../../state/barq-session';
import { VenueToday } from '../../state/venue-today';

type Section = 'members' | 'chat' | 'meetings' | 'fights';
type Api = Awaited<ReturnType<BarqSession['api']>>;
/** Chat refreshes this often while it's open. */
const CHAT_POLL_MS = 5000;

/** A clan's page: members and roles, the clan room, and meetings. */
@Component({
  selector: 'lt-clan-screen',
  imports: [
    AhAlert,
    AhButton,
    AhSegmentedControl,
    AhStepper,
    AhTabs,
    RouterLink,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './clan-screen.html',
  styleUrls: ['../screen.scss', '../social.scss', './clan-screen.scss'],
})
export class ClanScreen {
  protected readonly i18n = inject(BarqI18n);
  protected readonly session = inject(BarqSession);
  private readonly router = inject(Router);
  private readonly venue = inject(VenueToday);

  /** The clan's tag, from the route (`/clans/:tag`). */
  private readonly tag = toSignal(
    inject(ActivatedRoute).paramMap.pipe(map((p) => p.get('tag') ?? '')),
    { initialValue: '' },
  );

  protected readonly view = signal<ClanView | null>(null);
  protected readonly section = signal<Section>('members');
  protected readonly problem = signal<string | null>(null);
  protected readonly status = signal<string | null>(null);
  protected readonly busy = signal(false);

  protected readonly inviteHandle = signal('');
  protected readonly motto = signal('');

  protected readonly messages = signal<readonly MessageView[]>([]);
  protected readonly draft = signal('');
  protected readonly meetings = signal<readonly MeetingView[]>([]);
  protected readonly meetingTitle = signal('');
  protected readonly meetingAt = signal('');
  protected readonly meetingMinutes = signal(45);
  protected readonly meetingAgenda = signal('');

  protected readonly roles = CLAN_ROLES;

  protected readonly fights = signal<readonly FightView[]>([]);
  protected readonly fightTag = signal('');
  protected readonly fightDays = Array.from({ length: 14 }, (_, i) =>
    localDay(new Date(Date.now() + i * 86_400_000), FIRST_VENUE_BOOKING),
  );
  protected readonly fightDay = signal(this.fightDays[0]);
  protected readonly fightDaySlots = signal<readonly SlotView[]>([]);
  protected readonly fightPick = signal('');
  protected readonly fightSlots = signal<readonly string[]>([]);
  protected readonly fightAnswer = signal<Record<string, string>>({});
  protected readonly fightSlotsMax = FIGHT_SLOTS_MAX;
  protected readonly officer = computed(() => {
    const role = this.view()?.role;
    return role ? can(role, 'invite') : false;
  });
  protected readonly chatOpen = computed(() => !this.session.player()?.minor);
  /** A fight takes a slot of the arena, so it opens with booking. */
  protected readonly canFight = computed(() => this.venue.opens('booking'));
  protected readonly tabs = computed<AhTabItem<Section>[]>(() => {
    const t = this.i18n.t().clan.tabs;
    return [
      { id: 'members', label: t.members },
      { id: 'chat', label: t.chat },
      { id: 'meetings', label: t.meetings },
      ...(this.canFight() ? [{ id: 'fights' as const, label: t.fights }] : []),
    ];
  });
  protected readonly answers = computed(() => {
    const a = this.i18n.t().meetings.answers;
    return [
      { value: 'yes' as const, label: a.yes },
      { value: 'maybe' as const, label: a.maybe },
      { value: 'no' as const, label: a.no },
    ];
  });

  constructor() {
    effect(() => {
      const tag = this.tag();
      if (!tag) return;
      void this.attempt(async (api) => this.show(await api.clan(tag)));
    });
    effect(() => {
      const section = this.section();
      const view = this.view();
      if (!view?.role) return;
      if (section === 'chat' && this.chatOpen()) void this.refreshChat();
      if (section === 'meetings') void this.refreshMeetings();
      if (section === 'fights') void this.refreshFights();
    });
    const timer = setInterval(() => {
      if (this.section() === 'chat' && this.view()?.role && this.chatOpen()) {
        void this.refreshChat();
      }
    }, CHAT_POLL_MS);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }

  protected roleOptions(member: ClanMemberView): ClanRole[] {
    const mine = this.view()?.role;
    if (!mine) return [];
    return this.roles.filter(
      (r) => r === member.role || canSetRole(mine, member.role, r),
    );
  }

  protected canRemove(member: ClanMemberView): boolean {
    const mine = this.view()?.role;
    return !member.you && !!mine && canSetRole(mine, member.role, null);
  }

  protected setRole(member: ClanMemberView, role: string): void {
    const id = this.view()?.clan.id;
    if (!id || role === member.role) return;
    void this.attempt(async (api) =>
      this.show(await api.setRole(id, member.playerId, role as ClanRole)),
    );
  }

  protected remove(member: ClanMemberView): void {
    const id = this.view()?.clan.id;
    if (!id) return;
    void this.attempt(async (api) =>
      this.show(await api.removeMember(id, member.playerId)),
    );
  }

  protected answer(requestId: string, accept: boolean): void {
    const tag = this.tag();
    void this.attempt(async (api) => {
      await api.answerRequest(requestId, accept);
      this.show(await api.clan(tag));
    });
  }

  protected invite(event: Event): void {
    event.preventDefault();
    const id = this.view()?.clan.id;
    const handle = this.inviteHandle().trim();
    if (!id || !handle) return;
    void this.attempt(async (api) => {
      this.show(await api.invite(id, handle));
      this.inviteHandle.set('');
      this.status.set(this.i18n.t().clan.invited(handle));
    });
  }

  protected setRecruiting(recruiting: boolean): void {
    const id = this.view()?.clan.id;
    if (!id) return;
    void this.attempt(async (api) =>
      this.show(await api.updateClan(id, { recruiting })),
    );
  }

  protected saveMotto(event: Event): void {
    event.preventDefault();
    const id = this.view()?.clan.id;
    if (!id) return;
    void this.attempt(async (api) => {
      this.show(await api.updateClan(id, { motto: this.motto() }));
      this.status.set(this.i18n.t().clan.saved);
    });
  }

  protected leave(): void {
    const id = this.view()?.clan.id;
    if (!id || globalThis.confirm?.(this.i18n.t().clan.leaveConfirm) === false)
      return;
    void this.attempt(async (api) => {
      await api.leaveClan(id);
      await this.router.navigate(['/clan']);
    });
  }

  protected send(event: Event): void {
    event.preventDefault();
    const id = this.view()?.clan.id;
    const text = this.draft().trim();
    if (!id || !text) return;
    void this.attempt(async (api) => {
      const sent = await api.postMessage(id, text);
      this.draft.set('');
      this.messages.update((list) => [...list, sent]);
    });
  }

  protected report(message: MessageView): void {
    void this.attempt(async (api) => {
      const { hidden } = await api.reportMessage(message.id, 'abuse');
      this.status.set(this.i18n.t().chat.reported);
      if (hidden)
        this.messages.update((l) => l.filter((m) => m.id !== message.id));
    });
  }

  protected hide(message: MessageView): void {
    void this.attempt(async (api) => {
      await api.hideMessage(message.id);
      this.messages.update((l) => l.filter((m) => m.id !== message.id));
    });
  }

  protected canHide(message: MessageView): boolean {
    return message.you || this.officer();
  }

  protected rsvp(meeting: MeetingView, answer: RsvpAnswer): void {
    void this.attempt(async (api) => {
      const updated = await api.rsvp(meeting.id, answer);
      this.meetings.update((l) =>
        l.map((m) => (m.id === updated.id ? updated : m)),
      );
    });
  }

  protected plan(event: Event): void {
    event.preventDefault();
    const id = this.view()?.clan.id;
    const at = this.meetingAt();
    if (!id || !at || !this.meetingTitle().trim()) return;
    void this.attempt(async (api) => {
      await api.createMeeting(id, {
        title: this.meetingTitle(),
        agenda: this.meetingAgenda(),
        // The input is local time; the server keeps UTC.
        startsAt: new Date(at).toISOString(),
        durationMin: this.meetingMinutes(),
      });
      this.meetingTitle.set('');
      this.meetingAgenda.set('');
      this.meetings.set(await api.meetings(id));
    });
  }

  protected async pickFightDay(day: string): Promise<void> {
    this.fightDay.set(day);
    this.fightPick.set('');
    try {
      const api = await this.session.api();
      const view = await api.slots(FIRST_VENUE_SLUG, day);
      // A fight takes the whole arena: only empty slots.
      this.fightDaySlots.set(
        view.slots.filter((s) => s.bookable && s.kind === null),
      );
    } catch (error) {
      this.problem.set(this.i18n.problem(problemOf(error)));
    }
  }

  protected addFightSlot(): void {
    const start = this.fightPick();
    if (!start || this.fightSlots().includes(start)) return;
    if (this.fightSlots().length >= FIGHT_SLOTS_MAX) return;
    this.fightSlots.update((l) => [...l, start]);
  }

  protected removeFightSlot(start: string): void {
    this.fightSlots.update((l) => l.filter((s) => s !== start));
  }

  protected challenge(event: Event): void {
    event.preventDefault();
    const tag = this.fightTag()
      .trim()
      .replace(/^\[|\]$/g, '');
    if (!tag || this.fightSlots().length === 0) return;
    void this.attempt(async (api) => {
      await api.challenge(FIRST_VENUE_SLUG, tag, this.fightSlots());
      this.fightTag.set('');
      this.fightSlots.set([]);
      this.fights.set(await api.fights());
    });
  }

  protected acceptFight(fight: FightView): void {
    const slot = this.fightAnswer()[fight.id] ?? fight.slots[0];
    void this.attempt(async (api) => {
      await api.acceptFight(fight.id, slot);
      this.fights.set(await api.fights());
    });
  }

  protected declineFight(fight: FightView): void {
    void this.attempt(async (api) => {
      await api.declineFight(fight.id);
      this.fights.set(await api.fights());
    });
  }

  protected setFightAnswer(fightId: string, slot: string): void {
    this.fightAnswer.update((a) => ({ ...a, [fightId]: slot }));
  }

  private async refreshFights(): Promise<void> {
    await this.attempt(async (api) => this.fights.set(await api.fights()));
    if (this.officer() && this.fightDaySlots().length === 0) {
      await this.pickFightDay(this.fightDay());
    }
  }

  private show(view: ClanView): void {
    this.view.set(view);
    this.motto.set(view.clan.motto);
  }

  private async refreshChat(): Promise<void> {
    const id = this.view()?.clan.id;
    if (!id) return;
    try {
      const api = await this.session.api();
      const last = this.messages().at(-1)?.at ?? null;
      const fresh = await api.messages(id, last);
      if (fresh.length) {
        const seen = new Set(this.messages().map((m) => m.id));
        this.messages.update((l) => [
          ...l,
          ...fresh.filter((m) => !seen.has(m.id)),
        ]);
      }
    } catch {
      // The next poll tries again; a lost poll isn't worth an alert.
    }
  }

  private async refreshMeetings(): Promise<void> {
    const id = this.view()?.clan.id;
    if (!id) return;
    await this.attempt(async (api) =>
      this.meetings.set(await api.meetings(id)),
    );
  }

  private async attempt(work: (api: Api) => Promise<void>): Promise<void> {
    if (!this.session.player()) return;
    this.busy.set(true);
    this.problem.set(null);
    this.status.set(null);
    try {
      await work(await this.session.api());
    } catch (error) {
      this.problem.set(this.i18n.problem(problemOf(error)));
    } finally {
      this.busy.set(false);
    }
  }
}
