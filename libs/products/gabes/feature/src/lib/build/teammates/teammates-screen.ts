import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  linkedSignal,
  signal,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import {
  byAnswer,
  distanceM,
  isOnNow,
  type Landmark,
  nearestLandmark,
  type Nudge,
  type NudgeAnswer,
  nudgeRounds,
  placeAge,
  planGeo,
  SHARE_HOURS,
  type ShareHours,
  spotPlaces,
  type Teammate,
  teamOrder,
  toLatLon,
} from '@ah/products/gabes/domain';
import {
  AhButton,
  AhFoldSection,
  AhSegmentedControl,
  type SegmentedOption,
} from '@ah/ui';
import { isolate } from '../../i18n/isolate';
import { BuildStore } from '../build-store';
import { PageLead } from '../help/page-lead';
import { NotificationInvite } from '../notifications/notification-invite';
import { NudgeDialog, type NudgeTarget } from './nudge-dialog';
import { NudgeWordsList } from './nudge-words-list';
import { PlaceSharing } from './place-sharing';
import { type MapPerson, TeamMap } from './team-map';
import { TeammatesI18n } from './teammates-i18n';
import { TeammatesStore } from './teammates-store';

/** How often the page asks where everyone is, while it is in front, ms. */
const TEAM_EVERY_MS = 15_000;
/** The demo's people answer in seconds. */
const DEMO_EVERY_MS = 4_000;
/** A place vaguer than this says so, m. */
const VAGUE_M = 30;

/**
 * Teammates (ADR-0066): who is where, a nudge in two taps, and one's own
 * place to share or not. What the map shows is in the list too.
 */
@Component({
  selector: 'ga-teammates-screen',
  imports: [
    AhButton,
    AhFoldSection,
    AhSegmentedControl,
    NotificationInvite,
    NudgeDialog,
    NudgeWordsList,
    PageLead,
    TeamMap,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './teammates-screen.html',
  styleUrls: ['../build.scss', './teammates-screen.scss'],
})
export class TeammatesScreen {
  protected readonly i18n = inject(TeammatesI18n);
  protected readonly store = inject(TeammatesStore);
  protected readonly sharing = inject(PlaceSharing);
  private readonly build = inject(BuildStore);
  private readonly query = toSignal(inject(ActivatedRoute).queryParamMap);
  private readonly map = viewChild(TeamMap);

  /** Named in the address by a notification, or picked on the page. */
  protected readonly picked = linkedSignal<string | null>(
    () => this.query()?.get('who') ?? null,
  );
  protected readonly nudging = signal<NudgeTarget | null>(null);
  protected readonly message = signal('');

  protected readonly hours = signal<`${ShareHours}`>('8');
  protected readonly hourOptions = computed(
    (): readonly SegmentedOption<`${ShareHours}`>[] =>
      SHARE_HOURS.map((h) => ({
        value: `${h}`,
        label: this.i18n.t().share.hours[h],
      })),
  );

  protected readonly team = computed(() =>
    teamOrder(this.store.team(), this.store.me()),
  );
  private readonly mine = computed(() =>
    this.store.team().find((t) => t.id === this.store.me()),
  );
  /** Shared from this person's other phone, not from this one. */
  protected readonly elsewhere = computed(() =>
    this.sharing.on() ? null : (this.mine()?.until ?? null),
  );
  protected readonly seenBy = computed(() =>
    this.i18n.names(
      this.store
        .team()
        .filter((t) => t.sees && t.id !== this.store.me())
        .map((t) => t.fullName),
    ),
  );

  protected readonly people = computed((): readonly MapPerson[] => {
    const now = this.store.now();
    const me = this.store.me();
    return this.team().flatMap((t) => {
      const here = t.id === me ? this.sharing.here() : null;
      // This phone knows where it is before the server does.
      const place = here ? { ...here, at: now.toISOString() } : t.place;
      if (!place) return [];
      return [
        {
          id: t.id,
          name: t.fullName,
          lat: place.lat,
          lon: place.lon,
          accuracyM: place.accuracyM,
          age: placeAge(place.at, now),
          since: this.i18n.since(place.at, now),
          me: t.id === me,
        },
      ];
    });
  });
  private readonly placed = computed(
    () => new Map(this.people().map((p) => [p.id, p])),
  );
  /** The map is for who may see others on it, or to see oneself. */
  protected readonly mapShown = computed(
    () => this.store.canLocate() || this.people().length > 0,
  );

  /** What someone can be near: what is built, then the palms. */
  private readonly landmarks = computed(() => {
    const geo = planGeo(this.build.palms(), this.build.elements());
    const none: readonly Landmark[] = [];
    if (!geo) return { built: none, palms: none };
    const { palms } = this.build.state();
    const spots = spotPlaces(this.build.elements(), palms);
    return {
      built: this.build.elements().flatMap((e): Landmark[] => {
        const at = spots.get(e.id) ?? e.at;
        return at ? [{ id: e.id, name: e.code, ...toLatLon(geo, at) }] : [];
      }),
      palms: this.build
        .palms()
        .flatMap((p): Landmark[] =>
          p.at ? [{ id: p.id, name: p.code, ...toLatLon(geo, p.at) }] : [],
        ),
    };
  });

  /** Each person, and in words where they are. */
  protected readonly rows = computed(() => {
    const me = this.store.me();
    return this.team().map((mate) => ({
      mate,
      me: mate.id === me,
      placed: this.placed().has(mate.id),
      where: this.where(mate, mate.id === me),
      old: this.placed().get(mate.id)?.age === 'old',
    }));
  });

  /** What was said today: a nudge to the whole team is one line of it. */
  protected readonly today = computed(() => {
    const me = this.store.me();
    const t = this.i18n.t().history;
    return nudgeRounds(this.store.nudges()).map((round) => {
      const [n] = round;
      const from = isolate(n.fromName);
      const mine = n.fromId === me;
      const said = { id: n.round ?? n.id, said: this.i18n.said(n) };
      const when = this.i18n.build.app.time(n.at);
      if (mine && n.round) {
        return {
          ...said,
          who: t.youToAll,
          lines: [`${when} · ${this.howMany(round)}`, ...this.answers(round)],
        };
      }
      return {
        ...said,
        who: mine
          ? t.fromYou(isolate(n.toName))
          : n.round
            ? t.toAll(from)
            : t.toYou(from),
        lines: [`${when} · ${this.answer(n.answer)}`],
      };
    });
  });

  constructor() {
    const look = () => {
      if (globalThis.document?.visibilityState === 'hidden') return;
      void this.store.readTeam();
      void this.store.readNudges();
    };
    const timer = setInterval(
      look,
      this.store.demo ? DEMO_EVERY_MS : TEAM_EVERY_MS,
    );
    globalThis.document?.addEventListener('visibilitychange', look);
    inject(DestroyRef).onDestroy(() => {
      clearInterval(timer);
      globalThis.document?.removeEventListener('visibilitychange', look);
    });
    look();
    void this.store.readWords();
  }

  private answer(answer: NudgeAnswer | null): string {
    const t = this.i18n.t();
    return answer ? t.nudge.answers[answer] : t.history.noAnswer;
  }

  /** "3 of 5 answered". */
  private howMany(round: readonly Nudge[]): string {
    const n = (v: number) => this.i18n.build.n(v, 0);
    const answered = round.filter((x) => x.answer).length;
    return this.i18n.t().history.answered(n(answered), n(round.length));
  }

  /** "On my way: Ines K. and Rim B.", then the other answers. */
  private answers(round: readonly Nudge[]): string[] {
    return byAnswer(round).map(({ answer, nudges }) =>
      this.i18n
        .t()
        .history.who(
          this.answer(answer),
          this.i18n.names(nudges.map((n) => n.toName)),
        ),
    );
  }

  private where(mate: Teammate, me: boolean): string {
    const l = this.i18n.t().list;
    const n = (v: number, digits = 0) => this.i18n.build.n(v, digits);
    const p = this.placed().get(mate.id);
    if (!p) {
      if (mate.until) return l.noPlaceYet;
      if (me) return '';
      if (!mate.opens) return l.closed;
      if (!this.store.canLocate()) return '';
      const now = this.store.now();
      if (!mate.seenAt) return l.notSharing;
      const on = isOnNow(mate.seenAt, now)
        ? l.onNow
        : l.seen(this.i18n.since(mate.seenAt, now));
      return `${l.notSharing} · ${on}`;
    }
    const parts = [p.since];
    const { built, palms } = this.landmarks();
    const near = nearestLandmark(p, built) ?? nearestLandmark(p, palms);
    if (near) parts.push(l.near(isolate(near.landmark.name)));
    const mine = this.people().find((x) => x.me);
    if (mine && !me) {
      const metres = distanceM(mine, p);
      parts.push(
        metres < 1000
          ? l.fromYou(n(Math.round(metres / 5) * 5))
          : l.farFromYou(n(metres / 1000, 1)),
      );
    }
    if (p.accuracyM > VAGUE_M) parts.push(l.sure(n(Math.round(p.accuracyM))));
    return parts.join(' · ');
  }

  protected show(id: string): void {
    this.picked.set(id);
    this.map()?.lookAt(id);
    // On a phone, the map is above the list.
    globalThis.document
      ?.getElementById('team-map')
      ?.scrollIntoView?.({ block: 'nearest' });
  }

  protected async share(): Promise<void> {
    this.message.set('');
    if (await this.sharing.start(Number(this.hours()))) {
      await this.store.readTeam();
      const me = this.store.me();
      if (me && this.store.canLocate()) this.show(me);
    }
  }

  protected async stop(): Promise<void> {
    await this.sharing.stop();
    await this.store.readTeam();
  }

  protected time(iso: string): string {
    return this.i18n.build.app.time(iso);
  }

  protected retry(): void {
    this.store.state.set('loading');
    void this.store.readTeam();
  }
}
