import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { KNOTS, WALL_LIBRARY } from '@ah/products/gabes/domain/howto';
import { describe, expect, it } from 'vitest';
import { KNOT_PICTURES, pictureUrl } from '../knots/knot-pictures';
import { WALL_PICTURES, wallPictureUrl } from './wall-pictures';

const PUBLIC = resolve(
  __dirname,
  '../../../../../../../../apps/products/gabes/ops/public',
);
const LICENCE = /^(CC0|Public domain|CC BY(-SA)? [0-9.]+( [a-z]{2})?)$/;
const SOURCE = /^https:\/\/commons\.wikimedia\.org\/wiki\/File:/;

describe('climbing wall and knot photos', () => {
  it('belong to library entries, and each file is there', () => {
    const ids = new Set(WALL_LIBRARY.map((e) => e.id));
    for (const p of WALL_PICTURES) {
      expect(ids.has(p.entry), p.entry).toBe(true);
      expect(existsSync(PUBLIC + wallPictureUrl(p)), p.file).toBe(true);
    }
  });

  it('belong to knots and gear, and each file is there', () => {
    const ids = new Set(KNOTS.map((k) => k.id));
    for (const p of KNOT_PICTURES) {
      expect(ids.has(p.knot), p.knot).toBe(true);
      expect(existsSync(PUBLIC + pictureUrl(p)), p.file).toBe(true);
    }
  });

  it('name an author, a free licence and the page with the full licence', () => {
    for (const p of [...WALL_PICTURES, ...KNOT_PICTURES]) {
      expect(p.author.trim().length, p.file).toBeGreaterThan(0);
      expect(p.licence, p.file).toMatch(LICENCE);
      expect(p.source, p.file).toMatch(SOURCE);
    }
  });
});
