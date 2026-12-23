import { Box3, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import type { PalmItem, SpotItem } from '@ah/products/gabes/domain/scene';
import { ghostly, MeshKit, palmShape, spotShape } from './park-meshes';

const palm = (over: Partial<PalmItem> = {}): PalmItem => ({
  type: 'palm',
  id: 'p',
  code: 'P-01',
  at: { x: 0, y: 0 },
  heightM: 10,
  trunkM: 0.4,
  girthAt: null,
  leanDeg: 0,
  leanTowardDeg: 0,
  crown: 'unknown',
  signed: false,
  ...over,
});

/** Where the middle of a shape's top is, in plan terms: x east, y north. */
function topOf(o: ReturnType<typeof palmShape>) {
  o.updateMatrixWorld(true);
  const box = new Box3().setFromObject(o);
  const c = box.getCenter(new Vector3());
  return { x: c.x, y: -c.z, height: box.max.y };
}

describe('3D shapes from what was recorded', () => {
  const kit = new MeshKit(false);

  it('leans a palm towards the compass direction measured', () => {
    // Measured against the same palm standing straight: the crown isn't round.
    const upright = topOf(palmShape(kit, palm()));
    const east = topOf(
      palmShape(kit, palm({ leanDeg: 10, leanTowardDeg: 90 })),
    );
    expect(east.x - upright.x).toBeGreaterThan(0.3);
    expect(Math.abs(east.y - upright.y)).toBeLessThan(0.05);
    const north = topOf(
      palmShape(kit, palm({ leanDeg: 10, leanTowardDeg: 0 })),
    );
    expect(north.y - upright.y).toBeGreaterThan(0.3);
    expect(Math.abs(north.x - upright.x)).toBeLessThan(0.05);
  });

  it('draws a tower at the size it was given', () => {
    const tower: SpotItem = {
      type: 'spot',
      id: 't',
      code: 'T-01',
      kind: 'tower',
      at: { x: 0, y: 0 },
      deckM: 7,
      roundPalm: false,
      movable: true,
      turnDeg: 0,
      size: { widthM: 3, depthM: 2, heightM: 7 },
      seating: null,
      palmTrunkM: null,
      planned: false,
    };
    const o = spotShape(kit, tower);
    o.updateMatrixWorld(true);
    const box = new Box3().setFromObject(o);
    // The rail stands 1.1 m over the deck.
    expect(box.max.y).toBeCloseTo(8.1, 1);
    // 3 m wide, plus the rail's thickness.
    expect(box.max.x - box.min.x).toBeGreaterThan(2.95);
    expect(box.max.x - box.min.x).toBeLessThan(3.2);
  });

  it('draws what is only planned see-through', () => {
    const o = ghostly(kit, palmShape(kit, palm()));
    let seeThrough = 0;
    o.traverse((c) => {
      const m = (c as { material?: { transparent: boolean; opacity: number } })
        .material;
      if (m && m.transparent && m.opacity <= 0.5) seeThrough++;
    });
    expect(seeThrough).toBeGreaterThan(0);
  });
});
