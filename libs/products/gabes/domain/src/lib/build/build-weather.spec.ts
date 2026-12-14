import { describe, expect, it } from 'vitest';
import {
  limitsFor,
  limitsFromDraft,
  limitsDraftOf,
  NORM_LIMITS,
} from './build-weather';
import { BUILD_TASKS } from './models';

describe('limits from the norms', () => {
  it('cover every task, each with its source', () => {
    for (const task of BUILD_TASKS) {
      expect(NORM_LIMITS[task].task).toBe(task);
      expect(NORM_LIMITS[task].source.length).toBeGreaterThan(10);
    }
  });

  it('pass the form’s own checks, so they can be saved as they are', () => {
    for (const task of BUILD_TASKS) {
      const r = limitsFromDraft(limitsDraftOf(task, NORM_LIMITS[task]));
      expect(r.problems).toEqual([]);
    }
  });

  it('stand in only until the owner saves their own', () => {
    expect(limitsFor('height', undefined)).toEqual({
      limits: NORM_LIMITS.height,
      fromNorms: true,
    });
    const own = { ...NORM_LIMITS.height, maxWindKmh: 30, source: 'Ours' };
    expect(limitsFor('height', own)).toEqual({ limits: own, fromNorms: false });
  });
});
