import { describe, expect, it } from 'vitest';
import type { CourseElement } from './models';
import {
  defaultField,
  duplicatePiece,
  extendWall,
  fieldChecks,
  fieldFromTemplate,
  fieldMaterials,
  fieldToPlan,
  findSnap,
  fitOpening,
  freeEnds,
  movePiece,
  newPaintballField,
  newPiece,
  normalizeField,
  type PaintballField,
  pieceId,
  planToField,
  removePiece,
  stampTemplate,
  structureOf,
  turnPiece,
  unlinkPiece,
  updatePiece,
  wallEnd,
} from './paintball';

function withWall(f: PaintballField, x: number, y: number, turn = 0) {
  const piece = newPiece(pieceId(f), 'solid', { x, y }, turn);
  return { field: { ...f, pieces: [...f.pieces, piece] }, piece };
}

describe('paintball walls', () => {
  it('finds a wall’s ends from its centre, length and turn', () => {
    const w = newPiece('p-1', 'solid', { x: 0, y: 0 }, 90);
    expect(wallEnd(w, 'start')).toEqual({ x: 0, y: -1.2 });
    expect(wallEnd(w, 'end')).toEqual({ x: 0, y: 1.2 });
  });

  it('keeps an opening inside its wall', () => {
    const o = fitOpening(
      { widthM: 5, heightM: 3, sillM: 2, offsetM: 9 },
      { lengthM: 2.4, heightM: 2 },
    );
    expect(o.widthM).toBe(2.2);
    expect(o.heightM).toBe(1.9);
    expect(o.sillM).toBe(0);
    expect(o.offsetM).toBe(0);
  });

  it('gives a door, a window and a slot their holes', () => {
    expect(newPiece('a', 'door', { x: 0, y: 0 }).openings[0].sillM).toBe(0);
    expect(newPiece('b', 'window', { x: 0, y: 0 }).openings[0].sillM).toBe(1);
    expect(newPiece('c', 'door-window', { x: 0, y: 0 }).openings).toHaveLength(
      2,
    );
    expect(newPiece('d', 'solid', { x: 0, y: 0 }).openings).toEqual([]);
    expect(newPiece('e', 'flag', { x: 0, y: 0 }).team).toBe('a');
  });

  it('snaps a wall dropped near another’s end and joins them', () => {
    let { field } = withWall(defaultField(), 0, 0);
    const second = withWall(field, 3, 0.2);
    field = second.field;
    // Its start lands 0.3 m from the first wall's end: close enough.
    const r = movePiece(field, second.piece.id, { x: 2.7, y: 0.2 });
    expect(r.joined).not.toBeNull();
    const moved = r.field.pieces.find((p) => p.id === second.piece.id)!;
    expect(wallEnd(moved, 'start')).toEqual({ x: 1.2, y: 0 });
    expect(structureOf(r.field, 'p-1')).toEqual(new Set(['p-1', 'p-2']));
  });

  it('does not snap what is far away', () => {
    let { field } = withWall(defaultField(), 0, 0);
    field = withWall(field, 10, 0).field;
    const r = movePiece(field, 'p-2', { x: 8, y: 0 });
    expect(r.joined).toBeNull();
    expect(findSnap(r.field, new Set(['p-2']))).toBeNull();
  });

  it('moves and turns joined walls together', () => {
    const room = stampTemplate(defaultField(), 'room', { x: 0, y: 0 });
    expect(room.ids).toHaveLength(4);
    // Closed: no free ends.
    expect(freeEnds(room.field)).toEqual([]);
    const moved = movePiece(room.field, room.ids[0], { x: 5, y: 5 }).field;
    for (const id of room.ids) {
      const before = room.field.pieces.find((p) => p.id === id)!;
      const after = moved.pieces.find((p) => p.id === id)!;
      expect(after.x - before.x).toBeCloseTo(5);
      expect(after.y - before.y).toBeCloseTo(5);
    }
    const turned = turnPiece(room.field, room.ids[0], 90);
    expect(turned.pieces.every((p) => p.turnDeg % 90 === 0)).toBe(true);
    const first = turned.pieces.find((p) => p.id === room.ids[0])!;
    expect(first.turnDeg).toBe(90);
    expect(freeEnds(turned)).toEqual([]);
  });

  it('adds a wall from a free end, straight or turning', () => {
    const { field, piece } = withWall(defaultField(), 0, 0);
    const left = extendWall(
      field,
      { pieceId: piece.id, end: 'end' },
      'door',
      'left',
    );
    expect(left).not.toBeNull();
    expect(left!.piece.turnDeg).toBe(90);
    expect(wallEnd(left!.piece, 'start')).toEqual({ x: 1.2, y: 0 });
    // The joined end is taken now.
    expect(
      extendWall(
        left!.field,
        { pieceId: piece.id, end: 'end' },
        'solid',
        'straight',
      ),
    ).toBeNull();
    const back = extendWall(
      left!.field,
      { pieceId: piece.id, end: 'start' },
      'solid',
      'straight',
    );
    expect(back!.piece.turnDeg).toBe(180);
    expect(wallEnd(back!.piece, 'start')).toEqual({ x: -1.2, y: 0 });
  });

  it('unlinks, removes and duplicates', () => {
    const room = stampTemplate(defaultField(), 'corner', { x: 0, y: 0 });
    const alone = unlinkPiece(room.field, room.ids[0]);
    expect(structureOf(alone, room.ids[0]).size).toBe(1);
    const gone = removePiece(room.field, room.ids[1]);
    expect(gone.pieces).toHaveLength(1);
    expect(gone.links).toEqual([]);
    const copy = duplicatePiece(room.field, room.ids[0]);
    expect(copy.ids).toHaveLength(2);
    expect(copy.field.links).toHaveLength(2);
    expect(structureOf(copy.field, copy.ids[0]).size).toBe(2);
  });

  it('keeps a joined end in place when a wall gets longer', () => {
    const c = stampTemplate(defaultField(), 'corner', { x: 0, y: 0 });
    const second = c.field.pieces.find((p) => p.id === c.ids[1])!;
    const before = wallEnd(second, 'start');
    const next = updatePiece(c.field, { ...second, lengthM: 4 });
    const after = next.pieces.find((p) => p.id === second.id)!;
    expect(wallEnd(after, 'start')).toEqual(before);
    expect(next.links).toHaveLength(1);
  });
});

describe('paintball fields', () => {
  it('tidies a field as saved', () => {
    const f = normalizeField({
      widthM: 2,
      lengthM: 900,
      pieces: [newPiece('p-1', 'solid', { x: 0, y: 0 })],
      links: [
        {
          a: { pieceId: 'p-1', end: 'start' },
          b: { pieceId: 'p-9', end: 'end' },
        },
      ],
    });
    expect(f.widthM).toBe(10);
    expect(f.lengthM).toBe(200);
    expect(f.links).toEqual([]);
  });

  it('starts from templates with both teams', () => {
    for (const t of ['village', 'speedball'] as const) {
      const f = fieldFromTemplate(t);
      const teams = f.pieces
        .filter((p) => p.kind === 'start-box')
        .map((p) => p.team);
      expect(teams.sort()).toEqual(['a', 'b']);
      expect(fieldChecks(f).find((c) => c.id === 'outside')).toBeUndefined();
    }
    const village = fieldFromTemplate('village');
    expect(village.links.length).toBeGreaterThan(8);
  });

  it('flags pieces off the field, on each other, and tight doors', () => {
    let f = defaultField();
    f = { ...f, pieces: [newPiece('p-1', 'barrels', { x: 100, y: 0 })] };
    expect(fieldChecks(f).find((c) => c.id === 'outside')?.pieceIds).toEqual([
      'p-1',
    ]);
    f = {
      ...f,
      pieces: [
        newPiece('p-1', 'can', { x: 0, y: 0 }),
        newPiece('p-2', 'can', { x: 0.3, y: 0 }),
      ],
    };
    expect(
      fieldChecks(f).find((c) => c.id === 'overlap')?.pieceIds,
    ).toHaveLength(2);
    const door = newPiece('p-3', 'door', { x: 5, y: 5 });
    f = {
      ...f,
      pieces: [{ ...door, openings: [{ ...door.openings[0], widthM: 0.6 }] }],
    };
    expect(fieldChecks(f).some((c) => c.id === 'door-narrow')).toBe(true);
    const tall = newPiece('p-4', 'solid', { x: 0, y: 0 });
    f = { ...f, pieces: [{ ...tall, heightM: 2.6 }] };
    expect(fieldChecks(f).some((c) => c.id === 'freestanding')).toBe(true);
    expect(
      fieldChecks({ ...f, netHeightM: 3 }).find((c) => c.id === 'net-low')
        ?.level,
    ).toBe('warn');
  });

  it('estimates boards, posts, props and netting', () => {
    const room = stampTemplate(defaultField(), 'room', { x: 0, y: 0 }).field;
    const m = fieldMaterials(room);
    expect(m.wallM).toBe(9.6);
    expect(m.openings).toBe(3);
    // 4 walls of 3 posts each, one shared at each of the 4 joins.
    expect(m.posts).toBe(8);
    expect(m.boards).toBeGreaterThan(5);
    expect(m.netM2).toBe(Math.round(2 * (40 + 60 + 12) * 6));
    const props = fieldMaterials(fieldFromTemplate('village'));
    expect(props.drums).toBeGreaterThan(0);
    expect(props.tyres).toBeGreaterThan(0);
  });

  it('turns field points onto the site and back', () => {
    const f = { ...defaultField(), turnDeg: 90 };
    const p = fieldToPlan(f, { x: 10, y: 0 }, { x: 1, y: 0 });
    expect(p.x).toBeCloseTo(10);
    expect(p.y).toBeCloseTo(1);
    const back = planToField(f, { x: 10, y: 0 }, p);
    expect(back.x).toBeCloseTo(1);
    expect(back.y).toBeCloseTo(0);
  });

  it('puts a new field on the plan clear of the rest', () => {
    const tower: CourseElement = {
      id: 't',
      code: 'T-01',
      name: '',
      kind: 'tower',
      stage: 'planned',
      palmIds: [],
      at: { x: 0, y: 0 },
      plan: [],
      note: '',
      photoIds: [],
    };
    const e = newPaintballField('f', [tower], [], 'village');
    expect(e.code).toBe('PB-01');
    expect(e.field?.pieces.length).toBeGreaterThan(10);
    expect(Math.hypot(e.at!.x, e.at!.y)).toBeGreaterThan(20);
  });
});
