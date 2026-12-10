import {
  type Drill,
  drillFromDraft,
  drillProblems,
  emergencyPlanProblems,
  isPhone,
  lastDrill,
  SAMPLE_PLAN,
  telLink,
  tidyPlan,
} from './emergency';

const L = (s: string) => ({ ar: `ع ${s}`, fr: s, en: s });

describe('the emergency plan', () => {
  it('needs every section and contact in all three languages', () => {
    expect(emergencyPlanProblems(SAMPLE_PLAN)).toEqual([]);
    expect(
      emergencyPlanProblems({
        sections: [
          { title: { ...L('Alarm'), fr: ' ' }, body: L('Do this') },
          { title: L('Rescue'), body: { ...L('x'), ar: '' } },
        ],
        contacts: [{ name: { ...L('SAMU'), en: '' }, phone: '190' }],
      }),
    ).toEqual([
      { code: 'section-title', index: 0 },
      { code: 'section-body', index: 1 },
      { code: 'contact-name', index: 0 },
    ]);
  });

  it('takes a number that can be dialled', () => {
    expect(isPhone('190')).toBe(true);
    expect(isPhone('+216 75 000 000')).toBe(true);
    expect(isPhone('7')).toBe(false);
    expect(isPhone('call 190')).toBe(false);
    expect(isPhone('+216-75')).toBe(false);
    expect(telLink('+216 75 000 000')).toBe('tel:+21675000000');
    expect(
      emergencyPlanProblems({
        sections: [],
        contacts: [{ name: L('Doctor'), phone: 'soon' }],
      }),
    ).toEqual([{ code: 'contact-phone', index: 0 }]);
  });

  it('is kept trimmed, with single spaces in numbers', () => {
    expect(
      tidyPlan({
        sections: [{ title: L(' Alarm '), body: L('Go ') }],
        contacts: [{ name: L('SAMU'), phone: ' 190   1 ' }],
      }),
    ).toEqual({
      sections: [
        {
          title: { ar: 'ع  Alarm', fr: 'Alarm', en: 'Alarm' },
          body: { ar: 'ع Go', fr: 'Go', en: 'Go' },
        },
      ],
      contacts: [{ name: L('SAMU'), phone: '190 1' }],
    });
  });
});

describe('drills', () => {
  const draft = {
    doneOn: '2026-11-20',
    activityId: 'zip',
    scenario: 'Rider stuck mid-line',
    participants: ['s1', 's2'],
    minutes: '12',
    notes: '',
  };

  it('need a real past date, what was practised and who took part', () => {
    expect(drillProblems(draft, '2026-11-30')).toEqual([]);
    expect(
      drillProblems(
        { ...draft, doneOn: '2026-12-01', scenario: ' ', participants: [] },
        '2026-11-30',
      ),
    ).toEqual(['future-date', 'missing-scenario', 'no-participants']);
    expect(
      drillProblems({ ...draft, doneOn: '20/11/2026' }, '2026-11-30'),
    ).toEqual(['bad-date']);
  });

  it('take an optional time of 1 to 600 minutes', () => {
    expect(drillProblems({ ...draft, minutes: '' }, '2026-11-30')).toEqual([]);
    expect(drillProblems({ ...draft, minutes: '0' }, '2026-11-30')).toEqual([
      'bad-minutes',
    ]);
    expect(drillProblems({ ...draft, minutes: '1.5' }, '2026-11-30')).toEqual([
      'bad-minutes',
    ]);
  });

  it('are stored as done, each person once', () => {
    expect(
      drillFromDraft({ ...draft, participants: ['s1', 's1'] }, 'd1', 's9'),
    ).toEqual({
      id: 'd1',
      doneOn: '2026-11-20',
      activityId: 'zip',
      scenario: 'Rider stuck mid-line',
      participants: ['s1'],
      minutes: 12,
      notes: null,
      by: 's9',
    });
  });

  it('say when the last one was, at an activity or anywhere', () => {
    const d = (id: string, doneOn: string, activityId: string | null) =>
      ({ ...drillFromDraft(draft, id, 's1'), doneOn, activityId }) as Drill;
    const all = [
      d('a', '2026-10-01', 'zip'),
      d('b', '2026-11-01', null),
      d('c', '2026-09-01', 'zip'),
    ];
    expect(lastDrill(all, 'zip')?.id).toBe('a');
    expect(lastDrill(all, null)?.id).toBe('b');
    expect(lastDrill(all, 'golf')).toBeNull();
  });
});
