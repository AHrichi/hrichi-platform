import { GUIDES } from './guides';
import { KNOTS } from './knots';
import {
  nextStage,
  previousStage,
  type Procedure,
  PROCEDURES,
  procedureById,
  readyList,
  type RunStage,
  runProgress,
  searchProcedures,
} from './procedures';
import { foldForSearch } from '../search';

describe('procedures (ADR-0040)', () => {
  it('holds every safety guide and every knot or gear card with steps, once', () => {
    const withSteps = KNOTS.filter((k) => k.steps.length > 0);
    expect(PROCEDURES).toHaveLength(GUIDES.length + withSteps.length);
    expect(new Set(PROCEDURES.map((p) => p.id)).size).toBe(PROCEDURES.length);
    expect(PROCEDURES.every((p) => p.steps.length > 0)).toBe(true);
    expect(procedureById('guide-ladder')).toMatchObject({
      kind: 'safety',
      needsApproval: true,
      page: '/guides/safety/guide-ladder',
    });
    const knot = PROCEDURES.find((p) => p.kind === 'knot');
    expect(knot?.needsApproval).toBe(true);
    expect(knot?.page).toBe(`/guides/knots/${knot?.id}`);
    expect(PROCEDURES.some((p) => p.kind === 'gear')).toBe(true);
  });

  it('folds accents, Arabic vowels and letter forms for search', () => {
    expect(foldForSearch('Échelle  Sûre')).toBe('echelle sure');
    expect(foldForSearch('السُّلّم')).toBe(foldForSearch('السلم'));
    expect(foldForSearch('إطار')).toBe(foldForSearch('اطار'));
    expect(foldForSearch('رافعة')).toBe('رافعه');
    expect(foldForSearch('١٢')).toBe('12');
  });

  it('finds a guide by a word in any language, title matches first', () => {
    const ids = (q: string) => searchProcedures(q).map((p) => p.id);
    expect(ids('ladder')).toContain('guide-ladder');
    expect(ids('echelle')).toContain('guide-ladder');
    expect(ids('سلم')).toContain('guide-ladder');
    expect(ids('ladder')[0]).toBe('guide-ladder');
    expect(ids('ladder three points')).toEqual(['guide-ladder']);
    expect(ids('   ')).toEqual([]);
    expect(ids('zzzz-nothing')).toEqual([]);
  });

  it('walks ready, each step, the checks, then done, and back again', () => {
    const p: Procedure = {
      ...must(procedureById('guide-ladder')),
      steps: [L('a'), L('b')],
      check: [L('c')],
    };
    const walk: RunStage[] = [{ at: 'ready' }];
    while (must(walk.at(-1)).at !== 'done')
      walk.push(nextStage(p, must(walk.at(-1))));
    expect(walk).toEqual([
      { at: 'ready' },
      { at: 'step', index: 0 },
      { at: 'step', index: 1 },
      { at: 'check' },
      { at: 'done' },
    ]);
    expect(walk.map((s) => runProgress(p, s))).toEqual([0, 0, 1 / 3, 2 / 3, 1]);
    const back = [...walk].reverse().slice(1);
    let s: RunStage = { at: 'done' };
    for (const want of back) {
      s = previousStage(p, s);
      expect(s).toEqual(want);
    }
    expect(previousStage(p, { at: 'ready' })).toEqual({ at: 'ready' });
  });

  it('skips the checks when a guide has none, and lists what to wear first', () => {
    const p = must(procedureById('guide-ladder'));
    expect(p.check).toEqual([]);
    expect(nextStage(p, { at: 'step', index: p.steps.length - 1 })).toEqual({
      at: 'done',
    });
    expect(previousStage(p, { at: 'done' })).toEqual({
      at: 'step',
      index: p.steps.length - 1,
    });
    expect(readyList(p)).toEqual([...p.wear, ...p.before]);
  });
});

function L(en: string) {
  return { en, fr: en, ar: en };
}

/** The value, or a failed test saying it is missing. */
function must<T>(value: T | null | undefined): T {
  if (value === null || value === undefined) throw new Error('missing');
  return value;
}
