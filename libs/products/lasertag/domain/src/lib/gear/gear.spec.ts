import { readFileSync } from 'node:fs';
import { MODES } from '../match/log';
import { simulate, teamsFor } from '../match/simulate';
import { summarize } from '../match/summary';
import { MatchUploadSchema, uploadProblem } from '../match/upload';
import { PLAYABLE_WEAPONS, WEAPONS } from '../match/weapons';
import * as v from 'valibot';
import {
  type GearOrder,
  type GearReport,
  LineReader,
  orderLine,
  parseOrder,
  parseReport,
  reportLine,
} from './lines';
import { costOf, DEVICES, ledCurrentMa, PARTS, RESERVED_PINS } from './parts';
import { shoppingList, WIRING } from './parts';
import { pretendLines } from './pretend-gear';
import {
  nextStage,
  previousStage,
  type RunStage,
  runProgress,
} from './procedures';
import { LiveReferee, type RefereeOptions } from './referee';
import {
  cleanSizes,
  partWeightG,
  placement,
  printShapes,
  type Pt,
  SHELL_PARTS,
  SHELL_RANGES,
  SHELL_START,
  shellChecks,
  type ShellField,
  shellFile,
} from './shell';
import {
  decodeShot,
  encodeShot,
  GEAR_WEAPONS,
  IR,
  MAX_UNIT,
  readPulses,
  type Shot,
  shotPulses,
} from './shot';

const header = readFileSync(
  new URL('../../../gear/barq_shared.h', import.meta.url),
  'utf8',
);
const define = (name: string) => {
  const found = new RegExp(`#define ${name} (\\d+)`).exec(header);
  if (!found) throw new Error(`No ${name} in barq_shared.h`);
  return Number(found[1]);
};

const everyShot: Shot[] = [];
for (let unit = 1; unit <= MAX_UNIT; unit++) {
  for (const weapon of GEAR_WEAPONS) {
    for (let seq = 0; seq < 4; seq++) everyShot.push({ unit, weapon, seq });
  }
}

describe('a shot in infrared', () => {
  it('comes back as it was sent, for every blaster and weapon', () => {
    for (const shot of everyShot) {
      const pulses = shotPulses(encodeShot(shot));
      expect(decodeShot(readPulses(pulses) ?? 0)).toEqual(shot);
    }
  });

  it('survives a receiver that stretches and shortens pulses', () => {
    const word = encodeShot({ unit: 7, weapon: 'smg', seq: 2 });
    const late = shotPulses(word).map((us, i) => us + (i % 2 ? -180 : 180));
    expect(readPulses(late)).toBe(word);
  });

  it('is refused when one bit flipped', () => {
    for (const shot of everyShot) {
      const word = encodeShot(shot);
      for (let bit = 0; bit < 16; bit++) {
        expect(decodeShot(word ^ (1 << bit))).toBeNull();
      }
    }
  });

  it('is refused when cut short or not a shot', () => {
    const pulses = shotPulses(encodeShot({ unit: 7, weapon: 'smg', seq: 2 }));
    expect(readPulses(pulses.slice(0, 20))).toBeNull();
    expect(readPulses(pulses.map(() => 9000))).toBeNull();
    expect(readPulses([])).toBeNull();
  });

  it('keeps to what the receiver’s data sheet allows', () => {
    const cycles = (us: number) => (us * IR.carrierHz) / 1e6;
    for (const us of [IR.headerUs, IR.oneUs, IR.zeroUs]) {
      expect(cycles(us)).toBeGreaterThanOrEqual(10);
      expect(cycles(us)).toBeLessThanOrEqual(72);
    }
    expect(cycles(IR.gapUs)).toBeGreaterThanOrEqual(10);
    // A shot is over before the fastest weapon fires again.
    const longest = Math.max(
      ...everyShot.map((s) =>
        shotPulses(encodeShot(s)).reduce((a, b) => a + b, 0),
      ),
    );
    const fastest = Math.max(
      ...PLAYABLE_WEAPONS.map((w) => WEAPONS[w].fireRateRpm),
    );
    expect(longest / 1000).toBeLessThan(60_000 / fastest / 2);
  });
});

const REPORTS: GearReport[] = [
  { type: 'gateway', version: 1 },
  { type: 'hello', kind: 'vest', unit: 7 },
  { type: 'beat', kind: 'blaster', unit: 12, battery: 88 },
  { type: 'shot', unit: 7, weapon: 'sniper', seq: 3 },
  {
    type: 'hit',
    unit: 99,
    shooter: 1,
    weapon: 'claw',
    zone: 'shoulder',
    seq: 0,
  },
];
const ORDERS: GearOrder[] = [
  { type: 'match', on: true },
  { type: 'set', unit: 7, team: 'infected', weapon: 'claw', state: 'out' },
  { type: 'test', kind: 'vest', unit: 7 },
];

describe('the lines over USB', () => {
  it('come back as they were sent', () => {
    for (const r of REPORTS) expect(parseReport(reportLine(r))).toEqual(r);
    for (const o of ORDERS) expect(parseOrder(orderLine(o))).toEqual(o);
  });

  it('are dropped when damaged, made up or out of range', () => {
    const good = reportLine(REPORTS[3]);
    expect(parseReport(good.replace('7', '8'))).toBeNull();
    expect(parseReport('hello')).toBeNull();
    expect(parseReport('')).toBeNull();
    expect(parseReport('$XYZ,1*00')).toBeNull();
    expect(
      parseReport(
        reportLine({ type: 'shot', unit: 200, weapon: 'smg', seq: 1 }),
      ),
    ).toBeNull();
  });

  it('are found whatever way the bytes are cut', () => {
    const text = REPORTS.map((r) => `${reportLine(r)}\r\n`).join('');
    for (const size of [1, 3, 7, 200]) {
      const reader = new LineReader();
      const lines: string[] = [];
      for (let i = 0; i < text.length; i += size) {
        lines.push(...reader.push(text.slice(i, i + size)));
      }
      expect(lines.map(parseReport)).toEqual(REPORTS);
    }
  });
});

describe('the header the firmware shares', () => {
  it('has the app’s numbers', () => {
    expect(define('BARQ_IR_CARRIER_HZ')).toBe(IR.carrierHz);
    expect(define('BARQ_IR_HEADER_US')).toBe(IR.headerUs);
    expect(define('BARQ_IR_ZERO_US')).toBe(IR.zeroUs);
    expect(define('BARQ_IR_ONE_US')).toBe(IR.oneUs);
    expect(define('BARQ_IR_GAP_US')).toBe(IR.gapUs);
    expect(define('BARQ_IR_BITS')).toBe(IR.bits);
    expect(define('BARQ_IR_TOLERANCE_US')).toBe(IR.toleranceUs);
    expect(define('BARQ_MAX_UNIT')).toBe(MAX_UNIT);
    expect(define('BARQ_WEAPONS')).toBe(GEAR_WEAPONS.length);
  });

  it('has the app’s pins', () => {
    for (const device of ['blaster', 'vest'] as const) {
      for (const wire of WIRING[device]) {
        if (typeof wire.pin !== 'number') continue;
        const name = `BARQ_${device}_${wire.use}`
          .toUpperCase()
          .replace(/-/g, '_');
        expect(define(name), name).toBe(wire.pin);
      }
    }
  });

  it('has the app’s weapons', () => {
    const table = /BARQ_WEAPON_TABLE([\s\S]*?)\n\n/.exec(header)?.[1] ?? '';
    const rows = [...table.matchAll(/\{(\d+), (\d+), (\d+)\}/g)].map((m) =>
      m.slice(1).map(Number),
    );
    expect(rows).toEqual(
      GEAR_WEAPONS.map((id) => [
        Math.min(255, WEAPONS[id].magazine),
        Math.round(60_000 / WEAPONS[id].fireRateRpm),
        WEAPONS[id].reloadMs,
      ]),
    );
  });

  it('has worked examples that hold here too', () => {
    const shots = [
      ...header.matchAll(/\{(\d+), (\d+), (\d+), 0x([0-9A-F]{4})\}/g),
    ];
    expect(shots.length).toBeGreaterThanOrEqual(4);
    for (const [, unit, weapon, seq, word] of shots) {
      expect(
        encodeShot({
          unit: Number(unit),
          weapon: GEAR_WEAPONS[Number(weapon)],
          seq: Number(seq),
        }),
      ).toBe(parseInt(word, 16));
    }
    const lines = [...header.matchAll(/\{"(\$[^"]+)"\}/g)].map((m) => m[1]);
    expect(lines).toEqual([
      ...REPORTS.map(reportLine),
      ...ORDERS.map(orderLine),
    ]);
  });
});

function replay(mode: (typeof MODES)[number], seed: number) {
  const count = 8;
  const units = Array.from({ length: count }, (_, i) => i + 1);
  const log = simulate({
    mode,
    durationS: 180,
    seed,
    arena: { widthM: 30, lengthM: 20, measured: true },
    slots: teamsFor(mode, count).map((team, i) => ({
      team,
      weapon: PLAYABLE_WEAPONS[i % PLAYABLE_WEAPONS.length],
      gearId: null,
      label: `P${i}`,
    })),
  });
  const options: RefereeOptions = {
    ...log,
    infected: log.events.flatMap((e) =>
      e[0] === 'i' && e[3] < 0 ? [e[2]] : [],
    ),
    slots: log.slots.map((s, i) => ({ ...s, unit: units[i] })),
  };
  return { log, options, lines: pretendLines(log, units) };
}

describe('the live referee', () => {
  it('scores a match as the simulator that played it', () => {
    for (const mode of MODES) {
      for (const seed of [1, 7, 42]) {
        const { log, options, lines } = replay(mode, seed);
        const referee = new LiveReferee(options);
        referee.start();
        for (const { at, line } of lines) {
          const report = parseReport(line);
          if (report) referee.report(report, at);
        }
        referee.tick(180_001);
        expect(referee.over).toBe(true);
        const played = summarize(log);
        const judged = summarize(referee.log());
        const score = (s: (typeof played.slots)[number]) => [
          s.shots,
          s.hits,
          s.tags,
          s.deaths,
          s.assists,
          s.score,
          s.placement,
        ];
        expect(judged.winner, `${mode} ${seed}`).toBe(played.winner);
        expect(judged.slots.map(score)).toEqual(played.slots.map(score));
      }
    }
  });

  it('writes a match the server takes, without positions', () => {
    const { options, lines } = replay('team-deathmatch', 3);
    const referee = new LiveReferee(options);
    referee.start();
    for (const { at, line } of lines) {
      const report = parseReport(line);
      // Half the shot reports are lost on the way; the hits prove them.
      if (report && !(report.type === 'shot' && at % 400 === 0)) {
        referee.report(report, at);
      }
    }
    referee.tick(180_001);
    const log = referee.log();
    const upload = v.parse(MatchUploadSchema, {
      ...log,
      startedAt: '2026-12-27T10:00:00.000Z',
      slots: log.slots.map((s) => ({ ...s })),
      summary: summarize(log),
    });
    expect(uploadProblem(upload)).toBeNull();
  });

  const duel = (over: Partial<RefereeOptions> = {}) => {
    const referee = new LiveReferee({
      mode: 'team-deathmatch',
      durationS: 60,
      seed: 1,
      arena: { widthM: 20, lengthM: 20, measured: true },
      slots: [
        { unit: 3, team: 'red', weapon: 'sniper', gearId: null, label: 'A' },
        { unit: 5, team: 'blue', weapon: 'sniper', gearId: null, label: 'B' },
        { unit: 6, team: 'red', weapon: 'sniper', gearId: null, label: 'C' },
      ],
      ...over,
    });
    referee.start();
    const hit = (seq: number, at: number, unit = 5, shooter = 3) =>
      referee.report(
        { type: 'hit', unit, shooter, weapon: 'sniper', zone: 'front', seq },
        at,
      );
    const count = (kind: string) =>
      referee.log().events.filter((e) => e[0] === kind).length;
    return { referee, hit, count };
  };

  it('counts one shot once, however many sensors saw it', () => {
    const { hit, count } = duel();
    hit(1, 1000);
    hit(1, 1010);
    hit(1, 1040);
    expect(count('h')).toBe(1);
    expect(count('s')).toBe(1);
  });

  it('takes a player out, keeps them out, and brings them back', () => {
    const { referee, hit, count } = duel();
    hit(1, 1000);
    expect(hit(2, 3000)).toEqual([
      { type: 'set', unit: 5, team: 'blue', weapon: 'sniper', state: 'out' },
    ]);
    // Out: neither hit nor hitting.
    hit(3, 5000);
    hit(1, 5000, 3, 5);
    expect(count('h')).toBe(2);
    expect(referee.tick(10_999)).toEqual([]);
    expect(referee.tick(11_000)).toEqual([
      { type: 'set', unit: 5, team: 'blue', weapon: 'sniper', state: 'ready' },
    ]);
  });

  it('ignores teammates and strangers', () => {
    const { hit, count } = duel();
    hit(1, 1000, 6, 3);
    hit(1, 1000, 5, 44);
    expect(count('h')).toBe(0);
  });

  it('can be stopped early: whoever leads wins', () => {
    const { referee, hit } = duel();
    hit(1, 1000);
    hit(2, 2000);
    expect(referee.stop(5000)[0]).toEqual({ type: 'match', on: false });
    expect(summarize(referee.log()).winner).toBe('red');
    expect(referee.stop(6000)).toEqual([]);
  });

  it('tells a unit that restarts what it is, and locks all at the end', () => {
    const { referee, hit } = duel();
    hit(1, 1000);
    hit(2, 2000);
    expect(
      referee.report({ type: 'hello', kind: 'vest', unit: 5 }, 3000),
    ).toEqual([
      { type: 'set', unit: 5, team: 'blue', weapon: 'sniper', state: 'out' },
    ]);
    const end = referee.tick(60_001);
    expect(end[0]).toEqual({ type: 'match', on: false });
    expect(
      end.slice(1).every((o) => o.type === 'set' && o.state === 'locked'),
    ).toBe(true);
    expect(referee.tick(70_000)).toEqual([]);
  });
});

describe('the parts and the wiring', () => {
  it('uses each free pin once', () => {
    for (const device of DEVICES) {
      const pins = WIRING[device]
        .map((w) => w.pin)
        .filter((p) => typeof p === 'number');
      expect(new Set(pins).size).toBe(pins.length);
      expect(pins.filter((p) => RESERVED_PINS.includes(p))).toEqual([]);
    }
  });

  it('keeps the LED under its 200 mA peak, on a full battery', () => {
    const ohm = Number(
      /^(\d+) Ω/.exec(
        PARTS.find((p) => p.id === 'led-resistor')?.spec ?? '',
      )?.[1],
    );
    expect(ledCurrentMa(4.2, ohm)).toBeLessThan(200);
    expect(ledCurrentMa(3.3, ohm)).toBeGreaterThan(100);
  });

  it('lists and prices what to buy', () => {
    const lines = shoppingList(12);
    const qty = (id: string) => lines.find((l) => l.part.id === id)?.qty;
    expect(qty('board')).toBe(25);
    expect(qty('receiver')).toBe(84);
    expect(costOf(lines, { board: 2, receiver: 1 })).toEqual({
      total: 134,
      missing: lines.length - 2,
    });
  });
});

const signed = (path: readonly Pt[]) =>
  path.reduce((sum, [x, y], i) => {
    const [nx, ny] = path[(i + 1) % path.length];
    return sum + x * ny - nx * y;
  }, 0);

describe('the printed shell', () => {
  it('starts with sizes that pass every check', () => {
    expect(shellChecks(SHELL_START).filter((c) => !c.ok)).toEqual([]);
  });

  it('refuses a long thin case, and one too small for the battery', () => {
    const failed = (change: object) =>
      shellChecks({ ...SHELL_START, ...change })
        .filter((c) => !c.ok)
        .map((c) => c.id);
    expect(failed({ lengthMm: 240, heightMm: 60, loopMm: 90 })).toContain(
      'toy-shape',
    );
    expect(failed({ lengthMm: 140, focalMm: 60 })).toContain('battery-fits');
    expect(failed({ thicknessMm: 30 })).toContain('board-fits');
  });

  it('makes sound shapes at both ends of every size', () => {
    const inside = (p: Pt) => p.every(Number.isFinite);
    for (const [field, range] of Object.entries(SHELL_RANGES)) {
      for (const value of [range.min, range.max]) {
        const sizes = { ...SHELL_START, [field as ShellField]: value };
        for (const part of SHELL_PARTS) {
          for (const solid of printShapes(sizes, part)) {
            expect(solid.z1).toBeGreaterThan(solid.z0);
            expect(solid.outline.every(inside)).toBe(true);
            // Counter-clockwise, and bigger than its holes.
            const own = signed(solid.outline);
            expect(own, `${field} ${value} ${part}`).toBeGreaterThan(0);
            const holes = solid.holes.reduce(
              (a, h) => a + Math.abs(signed(h)),
              0,
            );
            expect(own).toBeGreaterThan(holes);
          }
        }
      }
    }
  });

  it('opens the wall for the lens, the charger and the trigger', () => {
    // Plate, two outer pieces, one inner piece, four screw posts.
    expect(printShapes(SHELL_START, 'left')).toHaveLength(8);
  });

  it('puts every part inside the case', () => {
    const s = SHELL_START;
    for (const part of SHELL_PARTS) {
      const m = placement(s, part);
      if (!m) continue;
      const column = (i: number) => m.slice(4 * i, 4 * i + 3);
      const [a, b, c] = [column(0), column(1), column(2)];
      const turn =
        a[0] * (b[1] * c[2] - b[2] * c[1]) -
        a[1] * (b[0] * c[2] - b[2] * c[0]) +
        a[2] * (b[0] * c[1] - b[1] * c[0]);
      // Turned, never mirrored: a printed part can't be.
      expect(turn, part).toBe(1);
      for (const solid of printShapes(s, part)) {
        for (const [x, y] of solid.outline) {
          for (const z of [solid.z0, solid.z1]) {
            const at = [0, 1, 2].map(
              (i) => a[i] * x + b[i] * y + c[i] * z + m[12 + i],
            );
            expect(at[0]).toBeGreaterThanOrEqual(-0.001);
            expect(at[0]).toBeLessThanOrEqual(s.lengthMm + 0.001);
            expect(at[1]).toBeGreaterThanOrEqual(-s.loopMm - 0.001);
            expect(at[1]).toBeLessThanOrEqual(s.heightMm + 0.001);
            expect(at[2]).toBeGreaterThanOrEqual(-0.001);
            expect(at[2]).toBeLessThanOrEqual(s.thicknessMm + 0.001);
          }
        }
      }
    }
  });

  it('joins every screw post to a wall, and not by a hair', () => {
    const s = SHELL_START;
    // The posts are the last four shapes of a half.
    for (const post of printShapes(s, 'left').slice(-4)) {
      const ys = post.outline.map((p) => p[1]);
      const into = Math.max(
        Math.max(...ys) - (s.heightMm - s.wallMm),
        s.wallMm - Math.min(...ys),
      );
      expect(into).toBeGreaterThan(0.5);
    }
  });

  it('weighs what a hand can hold', () => {
    const grams = SHELL_PARTS.reduce(
      (g, part) => g + partWeightG(SHELL_START, part),
      0,
    );
    expect(grams).toBeGreaterThan(80);
    expect(grams).toBeLessThan(400);
  });

  it('reads a file back, whatever is in it', () => {
    expect(cleanSizes(shellFile(SHELL_START).sizes)).toEqual(SHELL_START);
    expect(cleanSizes(null)).toEqual(SHELL_START);
    expect(cleanSizes({ lengthMm: 9999, color: 'black' })).toEqual({
      ...SHELL_START,
      lengthMm: SHELL_RANGES.lengthMm.max,
    });
  });
});

describe('a guide, step by step', () => {
  it('goes there and back', () => {
    const guide = { steps: ['a', 'b'], check: ['c'] };
    const seen: RunStage[] = [{ at: 'ready' }];
    for (let i = 0; i < 4; i++) seen.push(nextStage(guide, seen[i]));
    expect(seen.map((s) => s.at)).toEqual([
      'ready',
      'step',
      'step',
      'check',
      'done',
    ]);
    expect(runProgress(guide, seen[4])).toBe(1);
    let back = seen[4];
    for (let i = 0; i < 4; i++) back = previousStage(guide, back);
    expect(back).toEqual({ at: 'ready' });
  });
});

describe('the file Blender starts from', () => {
  it('is the one kept beside the Blender script', async () => {
    // Update it with `vitest -u` when the shell changes.
    await expect(
      `${JSON.stringify(shellFile(SHELL_START))}\n`,
    ).toMatchFileSnapshot(
      '../../../../../../../apps/lasertag-gear/blender/barq-shell.json',
    );
  });
});
