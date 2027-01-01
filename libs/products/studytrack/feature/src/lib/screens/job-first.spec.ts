import { TestBed } from '@angular/core/testing';
import { JOB_HOURS } from '@ah/products/studytrack/domain';
import { StudyActions } from '../state/study-actions';
import { openScreen, parts, settle, text } from '../testing/open-screen';

const DAY = '2026-12-29';

/** A card by its heading: its words, folded or not. */
const card = (root: HTMLElement, heading: string) =>
  Array.from(root.querySelectorAll('st-fold-card')).find((c) =>
    text(c.querySelector('.fold')).startsWith(heading),
  );

const send = (count: number, status: 'applied' | 'interview' = 'applied') => {
  const actions = TestBed.inject(StudyActions);
  for (let i = 0; i < count; i++) {
    actions.addApplication({
      day: DAY,
      company: `Example ${i + 1}`,
      role: 'Developer',
      channel: 'direct',
      status,
    });
  }
};

beforeEach(() => localStorage.clear());

describe('beside the plan, every week', () => {
  it('logs half an hour in one tap, and leaves the plan alone', async () => {
    const { root, store, press } = await openScreen('/today');
    const earned = store.model().earned;
    await press(/^Log 0.5 h of #40/);
    expect(store.state().logs[0]).toMatchObject({ s: 40, h: 0.5 });
    expect(text(card(root, 'Every week'))).toContain('0.5 of 1.25 h this week');
    expect(text(card(root, "Today's plan"))).toContain('0 h logged of 1.4 h');
    expect(store.model().earned).toBe(earned);
  });

  it('has nothing to finish in the log form: it goes on every week', async () => {
    const { harness, root } = await openScreen('/today');
    const form = card(root, 'Log a study session');
    expect(text(form)).toContain('This session finishes the skill');
    const select = form?.querySelector('select') as HTMLSelectElement;
    select.value = '41';
    select.dispatchEvent(new Event('change'));
    await settle(harness);
    expect(text(form)).not.toContain('This session finishes the skill');
  });

  it('leaves out the habit of a skill that is parked', async () => {
    const { harness, root } = await openScreen('/week');
    const habits = () =>
      Array.from(
        card(root, 'Weekly habits')?.querySelectorAll('st-check') ?? [],
      ).map(text);
    const all = habits();
    expect(all).toHaveLength(6);
    TestBed.inject(StudyActions).setParked(40, true);
    await settle(harness);
    expect(habits()).toHaveLength(5);
    expect(all.filter((h) => !habits().includes(h))).toEqual([
      expect.stringMatching(/French/),
    ]);
  });
});

describe('parking a skill', () => {
  it('takes it out of the totals and the end date, keeps its hours, and undoes', async () => {
    const { harness, root, store, press } = await openScreen('/plan');
    const actions = TestBed.inject(StudyActions);
    actions.logSession({
      skill: 17,
      hours: 2,
      day: DAY,
      note: '',
      finishes: false,
    });
    await settle(harness);
    const { totalEstimate, endAtPlan } = store.model();
    await press(/^Phase 4/);
    await press(/^Park #17 /);
    expect(store.model().totalEstimate).toBe(totalEstimate - 10);
    expect(store.model().endAtPlan).toBeLessThan(Number(endAtPlan));
    expect(text(root.querySelector('.toast'))).toContain(
      '#17 parked · its hours and ticks are kept',
    );

    await press(/^Parked/);
    const row = Array.from(root.querySelectorAll('st-parked-list li')).find(
      (li) => text(li).startsWith('#17 '),
    );
    expect(text(row)).toContain('2 of 10 h kept');
    await press(/^Bring back/, row);
    await press(/^Bring it back/);
    expect(store.model().totalEstimate).toBe(totalEstimate);
    expect(store.model().logged[17]).toBe(2);

    store.undo();
    expect(store.model().totalEstimate).toBe(totalEstimate - 10);
  });
});

describe('the job search', () => {
  const step = (root: HTMLElement) =>
    text(card(root, 'What your numbers say')?.querySelector('.lead'));

  it('says what the numbers ask for: the CV, the reach, or the practice', async () => {
    const { harness, root } = await openScreen('/jobs');
    const start = step(root);
    send(15);
    await settle(harness);
    const cv = step(root);
    send(25);
    await settle(harness);
    const reach = step(root);
    send(1, 'interview');
    await settle(harness);
    const works = step(root);
    send(4, 'interview');
    await settle(harness);
    const practise = step(root);
    expect(new Set([start, cv, reach, works, practise]).size).toBe(5);
    expect(cv).toMatch(/CV/);
    expect(works).toBe('Your CV works, keep the pace');
    expect(practise).toMatch(/[Pp]ractise/);
  });

  it('names what to apply as, and the title after the next skill', async () => {
    const { harness, root } = await openScreen('/jobs');
    const now = () => card(root, 'What to apply for now');
    expect(text(now()?.querySelector('.lead'))).toBe('Angular Developer');
    const words = parts(now()?.querySelector('.words'));
    expect(words).toHaveLength(1);
    const actions = TestBed.inject(StudyActions);
    actions.toggleDone(36);
    actions.toggleDone(14);
    await settle(harness);
    expect(text(now()?.querySelector('.lead'))).toContain(
      'Angular / Spring Boot Developer',
    );
    // The strongest title first; the earlier one still gets answers.
    expect(parts(now()?.querySelector('.words'))).toEqual([
      'Ingénieur Angular Spring Boot',
      ...words,
    ]);
  });

  it('parks the search once hired, with lighter weeks, and starts it again', async () => {
    const { harness, root, store, press } = await openScreen('/jobs');
    await press(/^I got the job/);
    expect(store.state().set).toMatchObject({ same: true, wh: JOB_HOURS });
    expect(store.state().park).toMatchObject({ 40: 1, 41: 1, 42: 1 });
    expect(store.model().targets.moved).toBe(true);
    expect(card(root, 'What your numbers say')).toBeUndefined();
    expect(card(root, 'Your odds of an offer')).toBeUndefined();
    expect(text(card(root, 'You have a job'))).toContain(
      'The weekly job search is parked, with its hours and ticks kept.',
    );

    // Undo, and nothing happened.
    store.undo();
    await settle(harness);
    expect(store.state().park).toEqual({});
    expect(store.state().set.same).toBeFalsy();
    expect(store.model().targets.moved).toBe(false);

    await press(/^I got the job/);
    await press(/^I'm looking again/);
    expect(card(root, 'Got the job?')).toBeDefined();
    expect(store.state().park).toEqual({});
  });
});
