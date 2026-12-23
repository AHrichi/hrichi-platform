import { describe, expect, it } from 'vitest';
import { buildEvent, foldBuild } from './events';
import { canRecord } from './crew';
import { recordKey } from './event-conflicts';
import {
  blankTask,
  isFor,
  nextSteps,
  openTasks,
  type TaskProgressEntry,
  taskEnd,
  taskProblems,
  taskViews,
  tasksOn,
  type WorkTask,
} from './tasks';

const task = (id: string, extra: Partial<WorkTask> = {}): WorkTask => ({
  ...blankTask(id, '2027-01-10'),
  title: `Task ${id}`,
  ...extra,
});

const step = (
  taskId: string,
  s: TaskProgressEntry['step'],
  at: string,
  id = `${taskId}-${s}-${at}`,
): TaskProgressEntry => ({ id, taskId, step: s, note: '', at, by: 'u1' });

const map = (...ts: WorkTask[]) => new Map(ts.map((t) => [t.id, t]));

function must<T>(v: T | undefined | null): T {
  if (v === undefined || v === null) throw new Error('missing');
  return v;
}

describe('tasks in the build log', () => {
  it('keeps the latest plan, drops deleted ones and adds every step', () => {
    const events = [
      buildEvent('e1', 'task.saved', '2027-01-09T08:00:00Z', 'o', task('a')),
      buildEvent('e2', 'task.saved', '2027-01-09T09:00:00Z', 'o', {
        ...task('a'),
        title: 'Renamed',
      }),
      buildEvent('e3', 'task.saved', '2027-01-09T08:00:00Z', 'o', task('b')),
      buildEvent('e4', 'task.saved', '2027-01-09T10:00:00Z', 'o', {
        ...task('b'),
        deletedAt: '2027-01-09T10:00:00Z',
      }),
      buildEvent('e5', 'task.progress', '2027-01-10T07:00:00Z', 'c', {
        id: 'p1',
        taskId: 'a',
        step: 'started',
        note: '',
      }),
    ];
    const s = foldBuild([...events, events[4] as (typeof events)[number]]);
    expect([...s.tasks.keys()]).toEqual(['a']);
    expect(must(s.tasks.get('a')).title).toBe('Renamed');
    expect(s.taskProgress).toEqual([
      {
        id: 'p1',
        taskId: 'a',
        step: 'started',
        note: '',
        at: '2027-01-10T07:00:00Z',
        by: 'c',
      },
    ]);
  });

  it('lets the crew take a task forward but not plan one', () => {
    expect(canRecord('task.progress', false)).toBe(true);
    expect(canRecord('task.saved', false)).toBe(false);
    expect(canRecord('task.saved', true)).toBe(true);
  });

  it('checks two plans of one task for a clash, never two steps', () => {
    const a = buildEvent('e1', 'task.saved', 't', null, task('a'));
    const p = buildEvent('e2', 'task.progress', 't', null, {
      id: 'p',
      taskId: 'a',
      step: 'done',
      note: '',
    });
    expect(recordKey(a)).toBe('task.saved:a');
    expect(recordKey(p)).toBeNull();
  });
});

describe('taskViews', () => {
  const today = '2027-01-10';

  it('follows the last step', () => {
    const v = taskViews(
      map(task('a')),
      [
        step('a', 'started', '2027-01-10T08:00:00Z'),
        step('a', 'stuck', '2027-01-10T09:00:00Z'),
        step('a', 'started', '2027-01-10T10:00:00Z'),
      ],
      today,
    );
    const a = must(v.get('a'));
    expect(a.status).toBe('started');
    expect(a.history).toHaveLength(3);
    expect(must(a.last).step).toBe('started');
  });

  it('waits for what comes first, then is free once it is done', () => {
    const tasks = map(task('dig'), task('pour', { after: ['dig'] }));
    expect(must(taskViews(tasks, [], today).get('pour')).status).toBe(
      'waiting',
    );
    const after = taskViews(
      tasks,
      [step('dig', 'done', '2027-01-10T09:00:00Z')],
      today,
    );
    expect(must(after.get('pour')).status).toBe('planned');
    expect(must(after.get('pour')).waitingFor).toEqual([]);
  });

  it('is late once its day has passed, but done stays done', () => {
    const tasks = map(
      task('a', { day: '2027-01-09' }),
      task('b', { day: '2027-01-09' }),
    );
    const v = taskViews(
      tasks,
      [step('b', 'done', '2027-01-09T17:00:00Z')],
      today,
    );
    expect(must(v.get('a')).status).toBe('late');
    expect(must(v.get('b')).status).toBe('done');
  });

  it('goes back to planned when reopened', () => {
    const v = taskViews(
      map(task('a')),
      [
        step('a', 'done', '2027-01-10T08:00:00Z'),
        step('a', 'reopened', '2027-01-10T09:00:00Z'),
      ],
      today,
    );
    expect(must(v.get('a')).status).toBe('planned');
  });
});

describe('lists', () => {
  const today = '2027-01-10';
  const tasks = map(
    task('late', { day: '2027-01-08' }),
    task('noon', { start: '12:00' }),
    task('early', { start: '07:30' }),
    task('any', { title: 'Any time' }),
    task('tomorrow', { day: '2027-01-11' }),
    task('done', { day: '2027-01-10' }),
  );
  const views = taskViews(
    tasks,
    [step('done', 'done', '2027-01-10T08:00:00Z')],
    today,
  );

  it('orders a day by start, then the rest by title', () => {
    expect(tasksOn(views.values(), today).map((v) => v.task.id)).toEqual([
      'early',
      'noon',
      'any',
      'done',
    ]);
  });

  it('lists what needs someone: late first, nothing done, nothing ahead', () => {
    expect(openTasks(views.values(), today).map((v) => v.task.id)).toEqual([
      'late',
      'early',
      'noon',
      'any',
    ]);
  });

  it('is for its people, or for anyone when nobody is named', () => {
    expect(isFor(task('a'), 'u1')).toBe(true);
    expect(isFor(task('a', { people: ['u2'] }), 'u1')).toBe(false);
    expect(isFor(task('a', { people: ['u1'] }), 'u1')).toBe(true);
    expect(isFor(task('a', { people: ['u1'] }), null)).toBe(false);
  });

  it('offers the steps that make sense', () => {
    expect(nextSteps('planned')).toEqual(['started', 'done']);
    expect(nextSteps('waiting')).toEqual([]);
    expect(nextSteps('started')).toEqual(['done', 'stuck']);
    expect(nextSteps('done')).toEqual(['reopened']);
  });
});

describe('taskProblems', () => {
  it('needs a title, a real day and a real time', () => {
    expect(taskProblems(task('a', { title: '  ' }), new Map())).toContain(
      'title',
    );
    expect(taskProblems(task('a', { day: '2027-13-40' }), new Map())).toContain(
      'day',
    );
    expect(taskProblems(task('a', { start: '25:00' }), new Map())).toContain(
      'start',
    );
    expect(taskProblems(task('a', { minutes: 2 }), new Map())).toContain(
      'minutes',
    );
    expect(
      taskProblems(task('a', { start: '08:15', minutes: 90 }), new Map()),
    ).toEqual([]);
  });

  it('refuses an order that goes round in a circle', () => {
    const others = map(
      task('b', { after: ['c'] }),
      task('c', { after: ['a'] }),
    );
    expect(taskProblems(task('a', { after: ['a'] }), others)).toEqual([
      'after-self',
    ]);
    expect(taskProblems(task('a', { after: ['b'] }), others)).toEqual([
      'after-loop',
    ]);
    expect(taskProblems(task('a', { after: ['c'] }), map(task('c')))).toEqual(
      [],
    );
  });
});

describe('taskEnd', () => {
  it('adds the length to the start, and stops at midnight', () => {
    expect(taskEnd(task('a', { start: '08:15', minutes: 90 }))).toBe('09:45');
    expect(taskEnd(task('a', { start: '23:30', minutes: 120 }))).toBe('23:59');
    expect(taskEnd(task('a', { start: '08:00' }))).toBeNull();
  });
});
