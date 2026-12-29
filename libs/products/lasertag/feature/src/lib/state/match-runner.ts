import {
  computed,
  DestroyRef,
  effect,
  inject,
  Injectable,
  signal,
  untracked,
} from '@angular/core';
import {
  type Gear,
  lobbyCall,
  type LobbyLine,
  type MatchLog,
  type MatchSummary,
  type ModeId,
  type RosterEntry,
  simulate,
  summarize,
  teamsFor,
  balanceTeams,
  type WeaponId,
} from '@ah/products/lasertag/domain';
import {
  LiveReferee,
  pretendLines,
  type TimedLine,
} from '@ah/products/lasertag/domain/gear';
import type { ArenaDot } from '../ui/arena-map';
import { BarqSession, type Problem, problemOf } from './barq-session';
import { GearLink } from './gear-link';
import { LobbyLink } from './lobby-link';

export type RunnerState = 'setup' | 'playing' | 'saving' | 'saved' | 'failed';

/** Who plays the shots: the computer, or blasters and vests. */
export type MatchSource = 'simulator' | 'gear';

export interface MatchSettings {
  readonly mode: ModeId;
  readonly minutes: number;
  readonly bots: number;
  readonly weapon: WeaponId;
  /** Skill points per roster entry, in order: deals balanced teams. */
  readonly skills?: readonly number[];
}

export interface FeedLine {
  readonly t: number;
  readonly shooter: string;
  readonly victim: string;
}

const STEP_MS = 100;

/** The number on a vest's sticker: `V-07` is kit 7. */
export function kitNumber(label: string): number | null {
  const found = /^V-0*([1-9]\d?)$/.exec(label);
  return found ? Number(found[1]) : null;
}

/**
 * The venue hub's match. Either the simulator plays a slot for every
 * checked-in player and every bot, and the counter watches it play out; or
 * the gear plays, and the live referee writes the same log as it happens.
 * Then the summary and the raw log go to the server, the same way.
 */
@Injectable()
export class MatchRunner {
  private readonly session = inject(BarqSession);

  readonly state = signal<RunnerState>('setup');
  readonly log = signal<MatchLog | null>(null);
  readonly summary = signal<MatchSummary | null>(null);
  readonly names = signal<readonly string[]>([]);
  readonly t = signal(0);
  readonly speed = signal(1);
  readonly paused = signal(false);
  readonly matchId = signal<string | null>(null);
  readonly logSaved = signal(true);
  readonly problem = signal<Problem | null>(null);

  private timer: ReturnType<typeof setInterval> | null = null;
  private sessionId = '';
  private startedAt = '';

  private readonly lobby = inject(LobbyLink);
  private readonly link = inject(GearLink);

  /** The gear plays this match: the clock is the real one. */
  readonly byGear = signal(false);
  /** Real time can't be paused or skipped; a made-up match can. */
  readonly realTime = computed(() => this.byGear() && !this.link.pretend());
  private referee: LiveReferee | null = null;
  private script: TimedLine[] = [];
  private unlisten: (() => void) | null = null;
  private lastTick = 0;

  constructor() {
    // Leaving the counter ends a match: nobody would be watching it.
    inject(DestroyRef).onDestroy(() => {
      if (this.state() === 'playing') this.lock();
      this.stopClock();
    });
    // The lobby TV follows the game: live while it plays, then the result.
    effect(() => {
      const state = this.state();
      const log = this.log();
      this.t();
      untracked(() => this.toLobby(state, log));
    });
  }

  private toLobby(state: RunnerState, log: MatchLog | null): void {
    if (!log) return;
    const names = this.names();
    const tags = this.tags();
    const board: LobbyLine[] = log.slots
      .map((s, slot) => ({
        slot,
        name: names[slot] ?? '?',
        team: s.team,
        tags: tags[slot] ?? 0,
      }))
      .sort((a, b) => b.tags - a.tags || a.slot - b.slot)
      .slice(0, 10);
    if (state === 'playing') {
      const teamScores: Record<string, number> = {};
      if (log.mode === 'team-deathmatch') {
        log.slots.forEach((s, slot) => {
          teamScores[s.team] = (teamScores[s.team] ?? 0) + (tags[slot] ?? 0);
        });
      }
      this.lobby.send({
        type: 'live',
        mode: log.mode,
        clockS: Math.floor(this.t() / 1000),
        endS: log.durationS,
        board,
        teamScores,
        feed: this.feed().slice(0, 5),
        call: lobbyCall(log, names, this.t()),
      });
    } else if (state === 'saving' || state === 'saved') {
      const summary = this.summary();
      this.lobby.send({
        type: 'result',
        mode: log.mode,
        winner: summary?.winner ?? 'draw',
        board,
        mvp: summary ? (names[summary.mvp] ?? null) : null,
      });
    }
  }

  readonly endMs = computed(() => {
    if (this.byGear()) return (this.log()?.durationS ?? 0) * 1000;
    const last = this.log()?.events.at(-1);
    return last ? last[1] : 0;
  });

  /** Tags per slot so far. */
  readonly tags = computed(() => {
    const log = this.log();
    const t = this.t();
    const tags = (log?.slots ?? []).map(() => 0);
    for (const e of log?.events ?? []) {
      if (e[1] > t) break;
      if (e[0] === 'k') tags[e[2]] += 1;
    }
    return tags;
  });

  /** The latest tags, newest first. */
  readonly feed = computed<readonly FeedLine[]>(() => {
    const log = this.log();
    const names = this.names();
    const t = this.t();
    const lines: FeedLine[] = [];
    for (const e of log?.events ?? []) {
      if (e[1] > t) break;
      if (e[0] === 'k')
        lines.push({ t: e[1], shooter: names[e[2]], victim: names[e[3]] });
    }
    return lines.slice(-5).reverse();
  });

  /** Where everyone in the game is now. */
  readonly dots = computed<readonly ArenaDot[]>(() => {
    const log = this.log();
    if (!log) return [];
    const t = this.t();
    const at = new Map<number, { x: number; y: number }>();
    const team = log.slots.map((s) => s.team);
    const down = new Set<number>();
    for (const e of log.events) {
      if (e[1] > t) break;
      if (e[0] === 'p') at.set(e[2], { x: e[3] / 10, y: e[4] / 10 });
      if (e[0] === 'k') down.add(e[3]);
      if (e[0] === 'r') down.delete(e[2]);
      if (e[0] === 'i') team[e[2]] = 'infected';
    }
    return [...at.entries()]
      .filter(([slot]) => !down.has(slot))
      .map(([slot, p]) => ({ slot, x: p.x, y: p.y, team: team[slot] }));
  });

  start(
    sessionId: string,
    roster: readonly RosterEntry[],
    gear: readonly Gear[],
    settings: MatchSettings,
    arena: MatchLog['arena'],
  ): void {
    const people = roster.map((r) => ({
      gearId: gear.find((g) => g.label === r.vest)?.id ?? null,
      label: r.name,
    }));
    const bots = Array.from({ length: settings.bots }, (_, i) => ({
      gearId: null,
      label: `Bot ${people.length + i + 1}`,
    }));
    const everyone = [...people, ...bots];
    const skills = settings.skills;
    const teams =
      settings.mode === 'team-deathmatch' && skills
        ? balanceTeams(everyone.map((_, i) => ({ points: skills[i] ?? 0 })))
        : teamsFor(settings.mode, everyone.length);
    this.byGear.set(false);
    const log = simulate({
      mode: settings.mode,
      durationS: settings.minutes * 60,
      seed: Math.floor(Math.random() * 2 ** 31),
      arena,
      slots: everyone.map((p, i) => ({
        team: teams[i],
        weapon: settings.weapon,
        gearId: p.gearId,
        label: p.label,
      })),
    });
    this.summary.set(summarize(log));
    this.play(
      sessionId,
      log,
      everyone.map((p) => p.label),
    );
  }

  private play(
    sessionId: string,
    log: MatchLog,
    names: readonly string[],
  ): void {
    this.sessionId = sessionId;
    this.startedAt = new Date().toISOString();
    this.log.set(log);
    this.names.set(names);
    this.t.set(0);
    this.speed.set(1);
    this.paused.set(false);
    this.matchId.set(null);
    this.problem.set(null);
    this.state.set('playing');
    this.lastTick = Date.now();
    this.timer = setInterval(() => this.tick(), STEP_MS);
  }

  /**
   * A match the gear plays. Needs a connected gateway and two players with
   * a numbered vest; answers false, and starts nothing, without them.
   */
  startByGear(
    sessionId: string,
    roster: readonly RosterEntry[],
    gear: readonly Gear[],
    settings: MatchSettings,
    arena: MatchLog['arena'],
  ): boolean {
    const wearers = roster.flatMap((r) => {
      const unit = kitNumber(r.vest);
      return unit === null ? [] : [{ unit, name: r.name, vest: r.vest }];
    });
    if (this.link.state() !== 'on' || wearers.length < 2) return false;
    const teams =
      settings.mode === 'team-deathmatch' && settings.skills
        ? balanceTeams(
            wearers.map((_, i) => ({ points: settings.skills?.[i] ?? 0 })),
          )
        : teamsFor(settings.mode, wearers.length);
    const pretend = this.link.pretend();
    const base = {
      mode: settings.mode,
      durationS: settings.minutes * 60,
      seed: Math.floor(Math.random() * 2 ** 31),
      arena,
    };
    const slots = wearers.map((w, i) => ({
      unit: w.unit,
      team: teams[i],
      weapon: settings.weapon,
      gearId: gear.find((g) => g.label === w.vest)?.id ?? null,
      label: w.name,
    }));
    this.script = [];
    let infected: number[] | undefined;
    if (pretend) {
      const played = simulate({
        ...base,
        slots: slots.map(({ team, weapon, gearId, label }) => ({
          team,
          weapon,
          gearId,
          label,
        })),
      });
      this.script = pretendLines(
        played,
        slots.map((s) => s.unit),
      );
      infected = played.events.flatMap((e) =>
        e[0] === 'i' && e[3] < 0 ? [e[2]] : [],
      );
    }
    const referee = new LiveReferee({
      ...base,
      slots,
      simulated: pretend,
      ...(infected ? { infected } : {}),
    });
    this.byGear.set(true);
    this.referee = referee;
    this.summary.set(null);
    this.unlisten = this.link.listen((report) =>
      this.obey(referee.report(report, this.now())),
    );
    this.obey(referee.start());
    this.play(
      sessionId,
      referee.log(),
      slots.map((s) => s.label),
    );
    return true;
  }

  /** Milliseconds into the match: the wall clock's, or the script's. */
  private now(): number {
    return this.realTime()
      ? Math.max(this.t(), this.t() + Date.now() - this.lastTick)
      : this.t();
  }

  private obey(orders: ReturnType<LiveReferee['start']>): void {
    for (const order of orders) this.link.send(order);
  }

  private tickGear(referee: LiveReferee): void {
    // A browser slows the timers of a hidden tab; the clock must not follow.
    const now = Date.now();
    const next = this.realTime()
      ? this.t() + (now - this.lastTick)
      : this.t() + STEP_MS * this.speed();
    this.lastTick = now;
    while (this.script.length > 0 && this.script[0].at <= next) {
      const line = this.script.shift() as TimedLine;
      this.t.set(Math.max(this.t(), line.at));
      this.link.take(line.line);
    }
    this.t.set(Math.min(next, this.endMs()));
    this.obey(referee.tick(next));
    this.log.set(referee.log());
    if (referee.over) void this.finish();
  }

  /** Ends the gear's match now, with whoever leads. */
  stop(): void {
    const referee = this.referee;
    if (this.state() !== 'playing' || !referee) return;
    this.lock();
    this.log.set(referee.log());
    void this.finish();
  }

  private lock(): void {
    if (this.referee) this.obey(this.referee.stop(this.now()));
  }

  private tick(): void {
    if (this.paused()) return;
    if (this.referee) {
      this.tickGear(this.referee);
      return;
    }
    const next = this.t() + STEP_MS * this.speed();
    if (next >= this.endMs()) {
      this.t.set(this.endMs());
      void this.finish();
    } else {
      this.t.set(next);
    }
  }

  togglePause(): void {
    this.paused.update((p) => !p);
  }

  faster(): void {
    this.speed.set(10);
  }

  skip(): void {
    if (this.referee) {
      this.speed.set(10_000);
      this.paused.set(false);
      return;
    }
    this.t.set(this.endMs());
    void this.finish();
  }

  reset(): void {
    this.stopClock();
    this.state.set('setup');
    this.log.set(null);
    this.summary.set(null);
  }

  private stopClock(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.unlisten?.();
    this.unlisten = null;
    this.referee = null;
    this.script = [];
  }

  private async finish(): Promise<void> {
    if (this.state() !== 'playing') return;
    this.stopClock();
    const log = this.log();
    if (!log) return;
    const summary = this.summary() ?? summarize(log);
    this.summary.set(summary);
    await this.save(log, summary);
  }

  /**
   * The internet was gone when the match ended: the same match is sent
   * again. The service knows one it already has, so it counts once.
   */
  async saveAgain(): Promise<void> {
    const log = this.log();
    const summary = this.summary();
    if (this.state() !== 'failed' || !log || !summary) return;
    await this.save(log, summary);
  }

  private async save(log: MatchLog, summary: MatchSummary): Promise<void> {
    this.state.set('saving');
    try {
      const api = await this.session.api();
      const saved = await api.uploadMatch(this.sessionId, {
        mode: log.mode,
        startedAt: this.startedAt,
        durationS: log.durationS,
        seed: log.seed,
        simulated: log.simulated,
        arena: log.arena,
        slots: log.slots.map((s) => ({ ...s })),
        summary: summary as never,
      });
      this.matchId.set(saved.matchId);
      // The summary is what players see; the raw log is for audits, so its
      // failure doesn't undo the match.
      const logPath = saved.logPath;
      try {
        if (logPath) await api.putMatchLog(logPath, log);
        this.logSaved.set(true);
      } catch {
        this.logSaved.set(false);
      }
      this.state.set('saved');
    } catch (error) {
      this.problem.set(problemOf(error));
      this.state.set('failed');
    }
  }
}
