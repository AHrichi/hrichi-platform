import type { MatchLog, TeamId } from '@ah/products/lasertag/domain';
import type { ArenaDot } from '../../ui/arena-map';

/** Nobody runs this far in a second: they came back at their base. */
const JUMP_M = 4;

interface Track {
  readonly t: number[];
  readonly x: number[];
  readonly y: number[];
  /** Out of the game, from one moment to the next. */
  readonly out: number[];
  readonly back: number[];
  infectedAt: number;
}

/** How many of these moments, in order, have passed. */
function passed(times: readonly number[], t: number): number {
  let low = 0;
  let high = times.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (times[middle] <= t) low = middle + 1;
    else high = middle;
  }
  return low;
}

/**
 * A finished game to watch from above. The log says where everyone is once
 * a second; in between they walk from one place to the next.
 */
export class Replay {
  readonly endMs: number;
  private readonly tracks: readonly Track[];
  private readonly tags: Readonly<Record<'red' | 'blue', number[]>> = {
    red: [],
    blue: [],
  };

  constructor(readonly log: MatchLog) {
    this.tracks = log.slots.map(() => ({
      t: [],
      x: [],
      y: [],
      out: [],
      back: [],
      infectedAt: Infinity,
    }));
    for (const e of log.events) {
      if (e[0] === 'p') {
        const track = this.tracks[e[2]];
        track.t.push(e[1]);
        track.x.push(e[3] / 10);
        track.y.push(e[4] / 10);
      } else if (e[0] === 'k') {
        this.tracks[e[3]].out.push(e[1]);
        const team = log.slots[e[2]].team;
        if (team === 'red' || team === 'blue') this.tags[team].push(e[1]);
      } else if (e[0] === 'r') {
        this.tracks[e[2]].back.push(e[1]);
      } else if (e[0] === 'i') {
        this.tracks[e[2]].infectedAt = e[1];
      }
    }
    this.endMs = log.events.at(-1)?.[1] ?? 0;
  }

  /** Tags of a team so far. */
  tagsOf(team: 'red' | 'blue', t: number): number {
    return passed(this.tags[team], t);
  }

  /** Everyone at this moment; who was tagged fades until they are back. */
  dots(t: number): ArenaDot[] {
    const dots: ArenaDot[] = [];
    this.tracks.forEach((track, slot) => {
      const i = passed(track.t, t) - 1;
      if (i < 0) return;
      const team: TeamId =
        t >= track.infectedAt ? 'infected' : this.log.slots[slot].team;
      const here = { x: track.x[i], y: track.y[i] };
      if (passed(track.out, t) > passed(track.back, t)) {
        dots.push({ slot, team, ...here, out: true });
        return;
      }
      if (i + 1 === track.t.length) {
        dots.push({ slot, team, ...here });
        return;
      }
      const next = { x: track.x[i + 1], y: track.y[i + 1] };
      if (Math.hypot(next.x - here.x, next.y - here.y) > JUMP_M) {
        dots.push({ slot, team, ...next });
        return;
      }
      const share = (t - track.t[i]) / (track.t[i + 1] - track.t[i]);
      dots.push({
        slot,
        team,
        x: here.x + (next.x - here.x) * share,
        y: here.y + (next.y - here.y) * share,
      });
    });
    return dots;
  }
}
