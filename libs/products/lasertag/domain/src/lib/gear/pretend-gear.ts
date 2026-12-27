import { HIT_ZONES, type MatchLog } from '../match/log';
import { reportLine } from './lines';

/** A line of text and when the pretend gateway sends it. */
export interface TimedLine {
  readonly at: number;
  readonly line: string;
}

/**
 * Turns a simulated match into the lines real gear would have sent, so the
 * whole path (lines, checksums, referee, scores) can be tried with no
 * hardware. Slot n plays with unit `units[n]`.
 */
export function pretendLines(
  log: MatchLog,
  units: readonly number[],
): TimedLine[] {
  const weapon = log.slots.map((s) => s.weapon);
  const seq = log.slots.map(() => 0);
  const lines: TimedLine[] = [];
  for (const e of log.events) {
    if (e[0] === 'i') weapon[e[2]] = 'claw';
    if (e[0] === 's') {
      seq[e[2]] = (seq[e[2]] + 1) & 3;
      lines.push({
        at: e[1],
        line: reportLine({
          type: 'shot',
          unit: units[e[2]],
          weapon: weapon[e[2]],
          seq: seq[e[2]],
        }),
      });
    }
    if (e[0] === 'h') {
      lines.push({
        at: e[1],
        line: reportLine({
          type: 'hit',
          unit: units[e[3]],
          shooter: units[e[2]],
          weapon: weapon[e[2]],
          zone: HIT_ZONES[e[4]],
          seq: seq[e[2]],
        }),
      });
    }
  }
  return lines;
}
