import {
  GABES_AT,
  type Localized,
  type Nudge,
  type NudgeAnswer,
  type NudgeKind,
  NUDGE_WORDS_MOST,
  type NudgeSaid,
  type NudgeWords,
  SAMPLE_STAFF,
  type Teammate,
} from '@ah/products/gabes/domain';
import { RemoteError } from '../remote-error';
import type { Reading, TeammateRemote } from './teammate-remote';

const ME = 'demo-staff-1';

const OWNER: Localized = { ar: 'المالك', fr: 'Propriétaire', en: 'Owner' };
const SUPERVISOR: Localized = {
  ar: 'المشرف',
  fr: 'Superviseur',
  en: 'Supervisor',
};
const CREW: Localized = {
  ar: 'عامل البناء',
  fr: 'Équipe de construction',
  en: 'Building crew',
};

/** A made-up person: where they walk, in metres from the middle. */
interface DemoMate {
  readonly role: Localized;
  readonly hears: boolean;
  readonly sees?: boolean;
  /** Minutes since the app last had them. */
  readonly seen: number | null;
  readonly place?: {
    readonly x: number;
    readonly y: number;
    readonly accuracyM: number;
    /** Minutes old; 0 is now, and on the move. */
    readonly old: number;
  };
}

const MATES: Readonly<Record<string, DemoMate>> = {
  'demo-staff-1': { role: OWNER, hears: true, sees: true, seen: 0 },
  'demo-staff-2': {
    role: SUPERVISOR,
    hears: true,
    sees: true,
    seen: 1,
    place: { x: -70, y: 40, accuracyM: 6, old: 0 },
  },
  'demo-staff-3': {
    role: CREW,
    hears: true,
    seen: 2,
    place: { x: 55, y: 62, accuracyM: 9, old: 0 },
  },
  'demo-staff-4': {
    role: CREW,
    hears: true,
    seen: 8,
    place: { x: 95, y: -48, accuracyM: 14, old: 8 },
  },
  'demo-staff-5': {
    role: CREW,
    hears: true,
    seen: 47,
    place: { x: -25, y: -85, accuracyM: 22, old: 47 },
  },
  'demo-staff-6': { role: CREW, hears: false, seen: 190 },
};

const MINUTE = 60_000;
/** Off the app for longer than this, someone doesn't answer the team. */
const AWAY_MIN = 30;
const M_PER_DEG = 111_320;

/**
 * The demo's team: people who walk about a made-up park, and who answer a
 * nudge a few seconds later. Whoever tries the demo shares their place with
 * nobody: it stays in this tab.
 */
export class DemoTeammates implements TeammateRemote {
  readonly demo = true;
  private mine: { until: number; at: Reading | null; when: number } | null =
    null;
  private list: Nudge[];
  private said: NudgeWords[] = [
    {
      id: 'demo-words-0',
      words: '🌴 Rendez-vous au parc',
      everyone: true,
      removable: true,
    },
  ];
  private next = 0;

  constructor(
    private readonly clock: () => number = () => Date.now(),
    /** How long someone takes to answer, ms. */
    private readonly thinkMs = 4000,
  ) {
    const at = new Date(this.clock() - 34 * MINUTE).toISOString();
    this.list = [
      {
        id: 'demo-nudge-0',
        kind: 'come',
        words: null,
        fromId: ME,
        fromName: this.nameOf(ME),
        toId: 'demo-staff-3',
        toName: this.nameOf('demo-staff-3'),
        at,
        answer: 'coming',
        answeredAt: at,
        round: null,
      },
    ];
  }

  async team(): Promise<readonly Teammate[]> {
    const now = this.clock();
    return SAMPLE_STAFF.map((s): Teammate => {
      const mate = MATES[s.id] as DemoMate;
      const ago = (minutes: number) =>
        new Date(now - minutes * MINUTE).toISOString();
      const mine = s.id === ME ? this.sharing() : null;
      return {
        id: s.id,
        fullName: s.fullName,
        role: mate.role,
        opens: true,
        hears: mate.hears,
        sees: mate.sees ?? false,
        seenAt: mate.seen === null ? null : ago(mate.seen),
        until: mine
          ? new Date(mine.until).toISOString()
          : mate.place
            ? new Date(now + 180 * MINUTE).toISOString()
            : null,
        place: mine?.at
          ? { ...mine.at, at: new Date(mine.when).toISOString() }
          : mate.place
            ? { ...this.walk(mate.place, now), at: ago(mate.place.old) }
            : null,
      };
    });
  }

  async nudges(): Promise<readonly Nudge[]> {
    const now = this.clock();
    const back: Nudge[] = [];
    this.list = this.list.map((n) => {
      const due = Date.parse(n.at) + this.thinkMs;
      if (n.fromId !== ME || n.answer || due > now) return n;
      const mate = MATES[n.toId];
      if (!mate?.hears) return n;
      // Not everyone looks at once: the team's answers come from who is on.
      if (n.round && (mate.seen ?? Infinity) > AWAY_MIN) return n;
      const at = new Date(due).toISOString();
      // Hello is answered with a hello: what being nudged looks like.
      if (n.kind === 'hello' && !n.round)
        back.push(this.make(n.toId, ME, 'hello', at));
      const comes = n.round ? !mate.sees : n.kind === 'come';
      const answer: NudgeAnswer = comes ? 'coming' : 'ok';
      return { ...n, answer, answeredAt: at };
    });
    this.list.unshift(...back);
    return this.list;
  }

  async nudge(
    to: string,
    kind: NudgeSaid,
    words: string | null = null,
  ): Promise<{ readonly hears: boolean }> {
    const now = this.clock();
    const last = this.list.find((n) => n.fromId === ME && n.toId === to);
    if (last && now - Date.parse(last.at) < 30_000) {
      throw new RemoteError('rejected', 'too-soon');
    }
    this.list.unshift({
      ...this.make(ME, to, kind, new Date(now).toISOString()),
      words,
    });
    return { hears: MATES[to]?.hears ?? false };
  }

  async nudgeWith(
    to: string,
    wordsId: string,
  ): Promise<{ readonly hears: boolean }> {
    const found = this.said.find((w) => w.id === wordsId);
    if (!found) throw new RemoteError('rejected', 'no-such-words');
    return this.nudge(to, 'own', found.words);
  }

  async nudgeTeam(say: NudgeKind | Pick<NudgeWords, 'id'>): Promise<void> {
    const now = this.clock();
    const own =
      typeof say === 'string' ? null : this.said.find((w) => w.id === say.id);
    if (own === undefined) throw new RemoteError('rejected', 'no-such-words');
    const last = this.list.find((n) => n.fromId === ME && n.round);
    if (last && now - Date.parse(last.at) < MINUTE) {
      throw new RemoteError('rejected', 'too-soon');
    }
    const kind = typeof say === 'string' ? say : 'own';
    const round = `demo-round-${++this.next}`;
    const at = new Date(now).toISOString();
    this.list.unshift(
      ...SAMPLE_STAFF.filter((s) => s.id !== ME).map((s) => ({
        ...this.make(ME, s.id, kind, at),
        words: own?.words ?? null,
        round,
      })),
    );
  }

  async words(): Promise<readonly NudgeWords[]> {
    return [...this.said].sort(
      (a, b) => Number(b.everyone) - Number(a.everyone),
    );
  }

  async addWords(words: string, everyone: boolean): Promise<string> {
    const same = this.said.find(
      (w) => w.words.toLowerCase() === words.toLowerCase(),
    );
    if (!same && this.said.length >= NUDGE_WORDS_MOST) {
      throw new RemoteError('rejected', 'too-many');
    }
    const id = same?.id ?? `demo-words-${++this.next}`;
    const kept = { id, words, everyone, removable: true };
    this.said = same
      ? this.said.map((w) => (w.id === id ? kept : w))
      : [...this.said, kept];
    return id;
  }

  async removeWords(id: string): Promise<boolean> {
    const before = this.said.length;
    this.said = this.said.filter((w) => w.id !== id);
    return this.said.length < before;
  }

  async answer(nudgeId: string, answer: NudgeAnswer): Promise<boolean> {
    const open = this.list.some((n) => n.id === nudgeId && !n.answer);
    const answeredAt = new Date(this.clock()).toISOString();
    this.list = this.list.map((n) =>
      n.id === nudgeId && !n.answer ? { ...n, answer, answeredAt } : n,
    );
    return open;
  }

  async share(minutes: number): Promise<string> {
    const until = this.clock() + minutes * MINUTE;
    this.mine = { until, at: this.mine?.at ?? null, when: this.clock() };
    return new Date(until).toISOString();
  }

  async here(at: Reading): Promise<string | null> {
    const mine = this.sharing();
    if (!mine) return null;
    this.mine = { ...mine, at, when: this.clock() };
    return new Date(mine.until).toISOString();
  }

  async stopSharing(): Promise<void> {
    this.mine = null;
  }

  private sharing() {
    if (this.mine && this.mine.until <= this.clock()) this.mine = null;
    return this.mine;
  }

  private nameOf(id: string): string {
    return SAMPLE_STAFF.find((s) => s.id === id)?.fullName ?? '';
  }

  private make(from: string, to: string, kind: NudgeSaid, at: string): Nudge {
    return {
      id: `demo-nudge-${++this.next}`,
      kind,
      words: null,
      fromId: from,
      fromName: this.nameOf(from),
      toId: to,
      toName: this.nameOf(to),
      at,
      answer: null,
      answeredAt: null,
      round: null,
    };
  }

  /** Who is on the app now walks round a small circle, 4 minutes a turn. */
  private walk(p: NonNullable<DemoMate['place']>, now: number): Reading {
    const turn = p.old ? 0 : (now / (4 * MINUTE)) * 2 * Math.PI;
    const x = p.x + 14 * Math.cos(turn);
    const y = p.y + 14 * Math.sin(turn);
    const cos = Math.cos((GABES_AT.lat * Math.PI) / 180);
    return {
      lat: GABES_AT.lat + y / M_PER_DEG,
      lon: GABES_AT.lon + x / (M_PER_DEG * cos),
      accuracyM: p.accuracyM,
    };
  }
}
