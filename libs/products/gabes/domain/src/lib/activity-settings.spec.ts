import {
  activityFromDraft,
  activityProblems,
  type ActivityDraft,
  draftOf,
  windLimitOf,
} from './activity-settings';
import { SAMPLE_ACTIVITIES } from './sample';

const good: ActivityDraft = {
  id: null,
  kind: 'zipline',
  name: { ar: 'زيبلاين', fr: 'Tyrolienne', en: 'Zipline' },
  requiredCrew: ['tower-operator', 'rescuer'],
  windSensitive: true,
  windLimit: '',
};

describe('activityProblems', () => {
  it('accepts a full draft, wind limit left for the inspector', () => {
    expect(activityProblems(good)).toEqual([]);
  });

  it('needs a name in every language', () => {
    expect(
      activityProblems({ ...good, name: { ...good.name, fr: '  ' } }),
    ).toEqual(['missing-name']);
  });

  it('needs at least one post (fail-safe)', () => {
    expect(activityProblems({ ...good, requiredCrew: [] })).toEqual([
      'no-crew',
    ]);
  });

  it('refuses a wind limit that is not 0 to 200 km/h', () => {
    for (const windLimit of ['0', '-5', '250', 'abc', '30 km/h']) {
      expect(activityProblems({ ...good, windLimit }), windLimit).toEqual([
        'bad-wind-limit',
      ]);
    }
    expect(activityProblems({ ...good, windLimit: '27,5' })).toEqual([]);
  });

  it('ignores the wind limit when wind doesn’t matter', () => {
    expect(
      activityProblems({ ...good, windSensitive: false, windLimit: 'abc' }),
    ).toEqual([]);
  });
});

describe('drafts', () => {
  it('turn into an activity, trimmed, limit as a number', () => {
    expect(
      activityFromDraft({
        ...good,
        name: { ar: ' زيبلاين ', fr: 'Tyrolienne ', en: ' Zipline' },
        windLimit: '27,5',
      }),
    ).toEqual({
      id: null,
      kind: 'zipline',
      name: { ar: 'زيبلاين', fr: 'Tyrolienne', en: 'Zipline' },
      requiredCrew: ['tower-operator', 'rescuer'],
      windSensitive: true,
      windLimitKmh: 27.5,
    });
  });

  it('drop the limit of an activity wind doesn’t affect', () => {
    expect(
      activityFromDraft({ ...good, windSensitive: false, windLimit: '30' })
        .windLimitKmh,
    ).toBeNull();
  });

  it('round-trip an existing activity', () => {
    const zipline = SAMPLE_ACTIVITIES[0];
    if (!zipline) throw new Error('no sample');
    expect(activityFromDraft(draftOf(zipline))).toEqual(zipline);
  });

  it('start blank, with no wind limit suggested', () => {
    expect(draftOf(null)).toMatchObject({ id: null, windLimit: '' });
    expect(windLimitOf('')).toBeNull();
  });
});
