import { describe, expect, it } from 'vitest';
import type { Localized } from '../models';
import { KNOT_GROUPS, KNOTS, TIED_GROUPS } from './knots';

const full = (l: Localized) =>
  [l.en, l.fr, l.ar].every((t) => t.trim().length > 0);

describe('knots, gear and look-alikes', () => {
  it('belong to a known group, each id once', () => {
    expect(new Set(KNOTS.map((k) => k.id)).size).toBe(KNOTS.length);
    for (const k of KNOTS) expect(KNOT_GROUPS, k.id).toContain(k.group);
  });

  it('are written in every language', () => {
    for (const k of KNOTS) {
      const texts = [
        k.name,
        k.use,
        ...k.when,
        ...k.steps,
        ...k.check,
        ...k.never,
        ...(k.limits ?? []),
        ...(k.compare ?? []).flatMap((c) => [c.name, c.tell, c.use, c.limit]),
      ];
      for (const t of texts) expect(full(t), k.id).toBe(true);
    }
  });

  it('tie knots in steps; gear says its limits', () => {
    for (const k of KNOTS) {
      if (TIED_GROUPS.has(k.group))
        expect(k.steps.length, k.id).toBeGreaterThan(1);
      else expect(k.limits?.length ?? 0, k.id).toBeGreaterThan(0);
    }
  });

  it('lay out at least two look-alikes, each drawn differently', () => {
    const mixups = KNOTS.filter((k) => k.group === 'mixups');
    expect(mixups.length).toBeGreaterThanOrEqual(10);
    for (const k of mixups) {
      const sketches = (k.compare ?? []).map((c) => c.sketch);
      expect(sketches.length, k.id).toBeGreaterThanOrEqual(2);
      expect(new Set(sketches).size, k.id).toBe(sketches.length);
    }
  });

  it('tell baudrier from harnais, and the carabiners apart', () => {
    const ids = KNOTS.map((k) => k.id);
    expect(ids).toContain('mix-harness');
    expect(ids).toContain('mix-carabiner-shape');
    expect(ids).toContain('mix-carabiner-gate');
    expect(KNOTS.find((k) => k.id === 'mix-harness')?.name.fr).toMatch(
      /Baudrier.*harnais/,
    );
  });
});
