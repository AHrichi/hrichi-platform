import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { STARTER_LIBRARY } from '@ah/products/gabes/domain';
import { describe, expect, it } from 'vitest';
import { MATERIAL_PHOTOS, photoUrl } from './material-photos';

const PUBLIC = resolve(
  __dirname,
  '../../../../../../../../apps/products/gabes/ops/public',
);

describe('library photos', () => {
  const ids = new Set(STARTER_LIBRARY.map((i) => i.id));

  it('belong to starter items, and each file is there', () => {
    for (const [id, photo] of Object.entries(MATERIAL_PHOTOS)) {
      expect(ids.has(id), id).toBe(true);
      expect(existsSync(PUBLIC + photoUrl(photo)), photo.file).toBe(true);
    }
  });

  it('name an author, a free licence and the page with the full licence', () => {
    for (const [id, p] of Object.entries(MATERIAL_PHOTOS)) {
      expect(p.author.trim().length, id).toBeGreaterThan(0);
      expect(p.licence, id).toMatch(
        /^(CC0|Public domain|CC BY(-SA)? [0-9.]+)$/,
      );
      expect(p.source, id).toMatch(
        /^https:\/\/commons\.wikimedia\.org\/wiki\/File:/,
      );
    }
  });
});
