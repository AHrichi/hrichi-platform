import { describe, expect, it } from 'vitest';
import {
  cableIssues,
  clipIssues,
  palmIssues,
  timberIssues,
  weldIssues,
} from './input-rules';

describe('input rules', () => {
  it('stops a low anchor under its own ground, and a sag past half the span', () => {
    const i = cableIssues({
      span: 30,
      high: 8,
      drop: 9,
      groundDrop: 0.5,
      sag: 16,
    });
    expect(i['drop']).toEqual({
      id: 'below-own-ground',
      severity: 'error',
      args: [8.5],
    });
    expect(i['sag']?.args).toEqual([15]);
    expect(cableIssues({ span: 30, high: 8, drop: 2, sag: 1 })).toEqual({});
  });

  it('warns when the typed weight is unlike the rope’s', () => {
    const rope = { construction: '6x36-iwrc' as const, diameterMm: 10 };
    // 0.404 kg/m expected; 4.04 is the kg/100 m row.
    expect(cableIssues({ weight: 4.04 }, rope)['weight']?.id).toBe(
      'weight-unlike-rope',
    );
    expect(cableIssues({ weight: 0.41 }, rope)).toEqual({});
  });

  it('wants whole clips and room for them', () => {
    expect(clipIssues({ count: 2.5 })['count']?.id).toBe('whole-number');
    expect(clipIssues({ turnBack: 70, saddle: 40 })['turnBack']?.args).toEqual([
      80,
    ]);
  });

  it('notices a beam laid flat and a ratio typed as a fraction', () => {
    const i = timberIssues({ width: 145, depth: 45, ratio: 0.003 });
    expect(i['depth']?.id).toBe('laid-flat');
    expect(i['ratio']?.severity).toBe('warn');
  });

  it('applies EN 1993-1-8’s weld limits and βw’s range', () => {
    const i = weldIssues({ leg: 4, length: 20, betaW: 1.2 });
    expect(i['leg']?.args).toEqual([4.24]);
    expect(i['length']?.args).toEqual([30]);
    expect(i['betaW']?.severity).toBe('error');
  });

  it('keeps the hollow inside the trunk and the attachment on the palm', () => {
    const i = palmIssues({ circBase: 100, hollow: 32, attach: 9, height: 8 });
    expect(i['hollow']?.args).toEqual([31.83]);
    expect(i['attach']?.id).toBe('attach-above-palm');
  });
});
