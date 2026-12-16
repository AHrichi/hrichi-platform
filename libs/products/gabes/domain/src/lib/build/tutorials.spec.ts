import { describe, expect, it } from 'vitest';
import { GUIDES } from './guides';
import { KNOTS } from './knots';
import { STARTER_LIBRARY } from './starter-library';
import {
  TUTORIALS,
  tutorialsFor,
  tutorialsForGuide,
  tutorialsForKnot,
  youtubeEmbedUrl,
} from './tutorials';

describe('video how-tos', () => {
  it('lists each video once, with a well-formed id', () => {
    const ids = TUTORIALS.map((t) => t.youtubeId);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[\w-]{11}$/);
  });

  it('points only at guides and items that exist', () => {
    const guides = new Set(GUIDES.map((g) => g.id));
    const items = new Set(STARTER_LIBRARY.map((i) => i.id));
    for (const t of TUTORIALS) {
      for (const g of t.guideIds)
        expect(guides, `${t.youtubeId} ${g}`).toContain(g);
      for (const i of t.itemIds)
        expect(items, `${t.youtubeId} ${i}`).toContain(i);
    }
  });

  it('gives every height guide something to watch', () => {
    for (const g of GUIDES.filter((x) => x.topic === 'height')) {
      expect(tutorialsForGuide(g.id).length, g.id).toBeGreaterThan(0);
    }
  });

  it('puts the reader’s language first', () => {
    const list = tutorialsFor('height', 'ar');
    const firstOther = list.findIndex((t) => t.lang !== 'ar');
    expect(list.slice(0, firstOther).every((t) => t.lang === 'ar')).toBe(true);
    expect(list.slice(firstOther).some((t) => t.lang === 'ar')).toBe(false);
    expect(tutorialsFor(null, 'en', 'fr').every((t) => t.lang === 'fr')).toBe(
      true,
    );
  });

  it('plays in the privacy-enhanced player', () => {
    expect(youtubeEmbedUrl('6bLZ-Fpk3Tg')).toBe(
      'https://www.youtube-nocookie.com/embed/6bLZ-Fpk3Tg?rel=0',
    );
  });

  it('has a unique id for every guide', () => {
    const ids = GUIDES.map((g) => g.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('points only at knots that exist, and shows every knot', () => {
    const knots = new Set(KNOTS.map((k) => k.id));
    expect(knots.size).toBe(KNOTS.length);
    for (const t of TUTORIALS)
      for (const k of t.knotIds)
        expect(knots, `${t.youtubeId} ${k}`).toContain(k);
    for (const k of KNOTS)
      expect(tutorialsForKnot(k.id).length, k.id).toBeGreaterThan(0);
  });
});
