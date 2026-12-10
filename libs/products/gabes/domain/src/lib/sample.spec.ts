import { checklistFor } from './checklist';
import { SAMPLE_IDS, sampleDay } from './sample';
import { activityStatus } from './status';

describe('the sample day', () => {
  const now = new Date('2026-12-01T10:00:00Z');
  const day = sampleDay(now);
  const state = (id: string) => {
    const activity = day.activities.find((a) => a.id === id);
    if (!activity) throw new Error(id);
    return activityStatus({
      activity,
      checks: day.checks.filter((c) => c.activityId === id),
      duties: day.duties,
      qualifications: day.qualifications,
      wind: day.wind,
      now,
      windMaxAgeMinutes: day.windMaxAgeMinutes,
    });
  };

  it('shows each state the board can show', () => {
    expect(state(SAMPLE_IDS.zipline).state).toBe('open');
    expect(state(SAMPLE_IDS.miniGolf).state).toBe('open');
    expect(state(SAMPLE_IDS.archery).state).toBe('paused');
    expect(state(SAMPLE_IDS.climbing).reasons).toEqual([
      { code: 'missing-crew', roles: ['instructor'] },
    ]);
    expect(state(SAMPLE_IDS.cinema).reasons).toEqual([
      { code: 'no-opening-check' },
    ]);
  });

  it('names every activity in all three languages', () => {
    for (const activity of day.activities) {
      for (const lang of ['ar', 'fr', 'en'] as const) {
        expect(activity.name[lang].trim().length).toBeGreaterThan(0);
      }
    }
  });

  it('gives every activity both checklists, in all three languages', () => {
    for (const activity of day.activities) {
      for (const kind of ['opening', 'closing'] as const) {
        const items = checklistFor(day.checklists, activity.id, kind);
        expect(items.length, `${activity.id} ${kind}`).toBeGreaterThan(0);
        for (const item of items) {
          for (const lang of ['ar', 'fr', 'en'] as const) {
            expect(item.text[lang].trim().length).toBeGreaterThan(0);
          }
        }
      }
    }
    const ids = day.checklists.map((i) => i.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('points every duty and check at a known activity and person', () => {
    const activities = new Set(day.activities.map((a) => a.id));
    const staff = new Set(day.staff.map((s) => s.id));
    for (const duty of day.duties) {
      expect(activities.has(duty.activityId)).toBe(true);
      expect(staff.has(duty.staffId)).toBe(true);
    }
    for (const check of day.checks) {
      expect(activities.has(check.activityId)).toBe(true);
      expect(staff.has(check.by)).toBe(true);
    }
  });
});
