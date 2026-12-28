import { TestBed } from '@angular/core/testing';
import { isFair } from '@ah/products/lasertag/domain/arena';
import { setupBarq } from '../../testing/fake-backend';
import { ArenaDesk } from './arena-desk';

const low = (x: number, y: number) =>
  ({ kind: 'low', turn: 'h', x, y }) as const;

describe('the arena being drawn', () => {
  beforeEach(() => {
    localStorage.clear();
    setupBarq();
  });
  const desk = () => TestBed.inject(ArenaDesk);

  it('starts from a small arena, even for both teams', () => {
    const d = desk();
    expect(d.plan().widthM).toBe(10);
    expect(isFair(d.plan())).toBe(true);
    expect(d.canUndo()).toBe(false);
  });

  it('undoes and redoes each step, and keeps a new name', () => {
    const d = desk();
    d.clear();
    expect(d.add(low(4, 1))).toBe(true);
    expect(d.plan().pieces).toHaveLength(2);
    expect(d.picked()).toEqual(low(4, 1));
    d.rename('Friday');
    d.undo();
    expect(d.plan().pieces).toHaveLength(0);
    // What was picked is gone with its step.
    expect(d.picked()).toBeNull();
    expect(d.plan().name).toBe('Friday');
    d.redo();
    expect(d.plan().pieces).toHaveLength(2);
    expect(d.canRedo()).toBe(false);
  });

  it('says no when there is no room, and changes nothing', () => {
    const d = desk();
    d.clear();
    d.add(low(4, 1));
    const before = d.plan();
    expect(d.add(low(4, 1))).toBe(false);
    d.pick(low(4, 1));
    expect(d.moveTo({ x: -1, y: 1 })).toBe(false);
    expect(d.plan()).toBe(before);
  });

  it('keeps its walls while a new size is being typed', () => {
    const d = desk();
    const pieces = d.plan().pieces.length;
    // Someone types "16" over the "10".
    d.resize({ widthM: 1, lengthM: 10 });
    d.resize({ widthM: 16, lengthM: 10 });
    expect(d.plan().widthM).toBe(16);
    expect(d.plan().pieces).toHaveLength(pieces);
    d.setPlayers(1);
    expect(d.players()).toBe(6);
  });

  it('moves, copies and removes what is picked', () => {
    const d = desk();
    d.clear();
    d.add(low(4, 1));
    expect(d.nudge({ x: 1, y: 0 })).toBe(true);
    expect(d.picked()).toEqual(low(5, 1));
    expect(d.copy()).toBe(true);
    expect(d.plan().pieces).toHaveLength(4);
    expect(d.remove()).toBe(true);
    expect(d.plan().pieces).toHaveLength(2);
    expect(d.picked()).toBeNull();
    d.pick('red');
    expect(d.nudge({ x: 0, y: 1 })).toBe(true);
    expect(isFair(d.plan())).toBe(true);
  });

  it('keeps the drawing on this device', () => {
    const d = desk();
    d.clear();
    d.add(low(4, 1));
    d.setPlayers(8);
    TestBed.resetTestingModule();
    setupBarq();
    expect(desk().plan().pieces).toHaveLength(2);
    expect(desk().players()).toBe(8);
  });

  it('starts afresh from a damaged drawing', () => {
    localStorage.setItem(
      'barq.team.arena.v1',
      JSON.stringify({ plan: { v: 1, name: 'x' }, players: -3 }),
    );
    expect(desk().plan().name).toBe('Starter');
    expect(desk().players()).toBe(6);
  });

  it('fills an arena for so many players, another each time', () => {
    const d = desk();
    d.fill(1);
    const one = d.plan();
    d.fill(2);
    expect(d.plan().pieces.length).toBeGreaterThan(4);
    expect(d.plan().pieces).not.toEqual(one.pieces);
    d.undo();
    expect(d.plan().pieces).toEqual(one.pieces);
  });
});
