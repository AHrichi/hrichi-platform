import { TestBed } from '@angular/core/testing';
import { provideAppMode } from '@ah/platform/app-mode';
import {
  BLANK,
  daysInARow,
  ProgressStore,
  readProgress,
} from './progress-store';

const store = (
  mode: 'standalone' | 'embedded-demo' = 'standalone',
): ProgressStore => {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({ providers: [provideAppMode(mode)] });
  return TestBed.inject(ProgressStore);
};

describe('the progress store', () => {
  beforeEach(() => localStorage.clear());

  it('keeps what was learnt for the next visit', () => {
    const first = store();
    first.setKnown('ch1-r1', true);
    first.answered('q1', false);
    first.answered('q2', false);
    first.answered('q1', true);
    first.addMarks([{ skill: 'gaps', right: true }]);
    first.finishedLesson('narrow', 0.8);
    first.finishedLesson('narrow', 0.5);

    const next = store();
    expect(next.known().has('ch1-r1')).toBe(true);
    expect(next.mistakes()).toEqual(['q2']);
    expect(next.accuracy()).toBe(1);
    expect(next.lessons().narrow).toEqual({ best: 0.8, times: 2 });
    expect(next.streak()).toBe(1);
  });

  it('keeps the demo apart from the app', () => {
    store('embedded-demo').setKnown('ch1-r1', true);
    expect(store().known().size).toBe(0);
  });

  it('gives any car any fault, and takes them back', () => {
    const garage = store();
    garage.chooseCar('old-city');
    const own = garage.vehicle().faults;
    garage.setFault('pulls', true);
    garage.setFault(own[0], false);
    expect(garage.vehicle().faults).toContain('pulls');
    expect(garage.vehicle().faults).not.toContain(own[0]);
    garage.resetFaults();
    expect(garage.vehicle().faults).toEqual(own);
  });

  it('erases what was learnt but not the settings', () => {
    const learner = store();
    learner.chooseCar('van');
    learner.setKnown('ch1-r1', true);
    learner.erase();
    expect(learner.known().size).toBe(0);
    expect(learner.vehicle().id).toBe('van');
  });

  it('survives anything found in storage', () => {
    for (const raw of [null, 4, [], { marks: 3, exams: [null], car: 'tank' }]) {
      expect(readProgress(raw)).toEqual(BLANK);
    }
    localStorage.setItem('code-route.v1', '{broken');
    expect(store().accuracy()).toBeNull();
  });
});

describe('days in a row', () => {
  const now = new Date(2027, 2, 1, 9);
  it('counts back from today, and across a month', () => {
    expect(daysInARow(['2027-02-27', '2027-02-28', '2027-03-01'], now)).toBe(3);
  });
  it('is still there in the morning, and gone after a missed day', () => {
    expect(daysInARow(['2027-02-28'], now)).toBe(1);
    expect(daysInARow(['2027-02-27'], now)).toBe(0);
  });
});
