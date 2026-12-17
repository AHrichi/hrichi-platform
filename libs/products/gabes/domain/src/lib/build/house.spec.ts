import { describe, expect, it } from 'vitest';
import type { CourseElement } from './models';
import {
  buttsAgainst,
  defaultHouse,
  fieldChecks,
  fieldMaterials,
  fieldOutline,
  houseFromTemplate,
  houseRoof,
  layoutOf,
  movePiece,
  newHouse,
  newPaintballField,
  newPiece,
  normalizeField,
  type PaintballField,
  pieceId,
  stampTemplate,
  structureOf,
  wallsBox,
} from './paintball';
import { parkModel } from './park-model';

const ids = (f: PaintballField) => fieldChecks(f).map((c) => c.id);

describe('a house from the wall kit', () => {
  it('is a house with a plot, a roof and no netting', () => {
    const h = defaultHouse();
    expect(h.use).toBe('house');
    expect(h.roof).toBe('pitched');
    expect(h.netHeightM).toBe(0);
    expect(normalizeField(h)).toEqual(h);
    // Older fields saved before houses were paintball fields.
    const old = normalizeField({ widthM: 30, lengthM: 40 });
    expect(old.use).toBe('paintball');
    expect(old.roof).toBe('none');
  });

  it('gives a house its own walls: taller, with a door to walk through', () => {
    const door = newPiece('p-1', 'door', { x: 0, y: 0 }, 0, null, 'house');
    expect(door.heightM).toBe(2.5);
    expect(door.lengthM).toBe(3.6);
    expect(door.openings[0]).toMatchObject({ heightM: 2.04, sillM: 0 });
    const field = newPiece('p-1', 'door', { x: 0, y: 0 });
    expect(field.heightM).toBe(2);
  });

  it('builds a closed cabin, centred, with a door and windows', () => {
    const h = houseFromTemplate('house-cabin');
    expect(h.pieces.map((p) => p.kind)).toEqual([
      'door',
      'window',
      'window',
      'window',
    ]);
    // Four walls, four joins: a closed room that moves as one.
    expect(h.links.length).toBe(4);
    expect(structureOf(h, h.pieces[0].id).size).toBe(4);
    expect(wallsBox(h)).toEqual({
      minX: -2.46,
      maxX: 2.46,
      minY: -1.86,
      maxY: 1.86,
    });
    expect(ids(h)).toEqual([]);
  });

  it('stands the inner wall of two rooms against the outer walls', () => {
    const h = houseFromTemplate('house-two-rooms');
    const inner = h.pieces.at(-1)!;
    expect(inner.kind).toBe('door');
    expect(structureOf(h, inner.id).size).toBe(1);
    expect(buttsAgainst(h, inner, 'start')).not.toBeNull();
    expect(buttsAgainst(h, inner, 'end')).not.toBeNull();
    // Braced at both ends, touching but not overlapping: nothing to flag.
    expect(ids(h)).toEqual([]);
  });

  it('flags a tall wall standing alone, a house with no door, a low door', () => {
    let h = defaultHouse();
    h = {
      ...h,
      pieces: [newPiece('p-1', 'solid', { x: 0, y: 0 }, 0, null, 'house')],
    };
    expect(ids(h)).toEqual(['freestanding', 'no-door']);
    const door = newPiece('p-2', 'door', { x: 0, y: 3 }, 0, null, 'house');
    const low = { ...door, openings: [{ ...door.openings[0], heightM: 1.9 }] };
    h = { ...h, pieces: [...h.pieces, low] };
    expect(ids(h)).toContain('door-low');
    expect(ids(h)).not.toContain('no-door');
    // A house has no netting to check.
    expect(ids(h)).not.toContain('net-low');
    expect(ids(h)).not.toContain('start-boxes');
  });

  it('snaps an inner wall square against a wall’s face', () => {
    let h = houseFromTemplate('house-cabin');
    const inner = newPiece(
      pieceId(h),
      'door',
      { x: 0, y: -3 },
      90,
      null,
      'house',
    );
    h = { ...h, pieces: [...h.pieces, { ...inner, lengthM: 2.5 }] };
    // Let go with its start 0.3 m short of the inside of the south wall.
    // The south wall's inner face is at y -1.74.
    const r = movePiece(h, inner.id, { x: 0.5, y: -1.74 + 0.3 + 1.25 });
    expect(r.joined).toBeNull();
    expect(r.butts).toBe(h.pieces[0].id);
    const moved = r.field.pieces.find((p) => p.id === inner.id)!;
    expect(buttsAgainst(r.field, moved, 'start')).not.toBeNull();
    expect(moved.y).toBeCloseTo(-1.74 + 1.25, 2);
  });

  it('stamps a house room with house walls', () => {
    const r = stampTemplate(defaultHouse(), 'house-room', { x: 0, y: 0 });
    expect(r.ids.length).toBe(4);
    expect(r.field.links.length).toBe(4);
    expect(r.field.pieces.every((p) => p.heightM === 2.5)).toBe(true);
  });

  it('puts a roof over the walls and lists two skins of boards', () => {
    const h = houseFromTemplate('house-cabin');
    const roof = houseRoof(h)!;
    expect(roof.kind).toBe('pitched');
    expect(roof.alongX).toBe(true);
    expect(roof.eavesM).toBe(2.5);
    expect(roof.riseM).toBeCloseTo(
      ((3.72 + 0.6) / 2) * Math.tan((25 * Math.PI) / 180),
      1,
    );
    expect(houseRoof({ ...h, roof: 'none' })).toBeNull();
    const m = fieldMaterials(h);
    expect(m.doors).toBe(1);
    expect(m.windows).toBe(3);
    expect(m.netM2).toBe(0);
    expect(m.floorM2).toBeCloseTo(4.92 * 3.72, 1);
    expect(m.roofM2).toBeGreaterThan(m.floorM2);
    const once = fieldMaterials({ ...h, use: 'paintball' });
    expect(m.boards).toBeGreaterThan(once.boards * 1.8);
  });

  it('is a house element on the plan and in the 3D park', () => {
    const e = newHouse('h1', [], [], 'house-cabin', { x: 10, y: 5 });
    expect(e.kind).toBe('house');
    expect(e.code).toBe('H-01');
    expect(layoutOf({ kind: 'house' }).use).toBe('house');
    expect(fieldOutline(layoutOf(e), e.at!)).toHaveLength(4);
    const model = parkModel([], [e as CourseElement]);
    expect(model.items[0]).toMatchObject({ type: 'field', kind: 'house' });
  });

  it('lands a new house clear of a paintball field’s whole outline', () => {
    const field = newPaintballField('f1', [], [], 'village', { x: 0, y: 0 });
    const h = newHouse('h1', [field], [], 'house-cabin');
    // The village is 40 × 60 m with 3 m round it: well past its corner.
    expect(Math.hypot(h.at!.x, h.at!.y)).toBeGreaterThan(
      Math.hypot(23, 33) + Math.hypot(6, 5),
    );
  });
});
