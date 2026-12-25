import { isoDay, parseDay } from './dates';
import {
  changeMoment,
  CLOSE_DAYS,
  FOLLOW_UP_DAYS,
  followUpMessage,
  jobHistory,
  jobLink,
  jobStage,
  type JobTask,
  jobTask,
  jobTasks,
  moveJob,
  removeJob,
  setJobTrack,
  wroteToThem,
} from './follow-up';
import type { ApplicationStatus } from './plan.data';
import {
  type Application,
  blankState,
  JOB_EVENTS_MAX,
  JOB_TEXT_MAX,
  jobTextKey,
  normalizeState,
  type TrackState,
} from './state';

const DAY = parseDay('2027-01-04');
const on = (days: number) => isoDay(DAY + days);

const app = (
  id: string,
  st: ApplicationStatus = 'applied',
  d = on(0),
): Application => ({
  id,
  d,
  co: `Company ${id}`,
  role: 'Developer',
  ch: 'site',
  st,
  iv: false,
});

const withApps = (...apps: Application[]): TrackState => ({
  ...blankState(),
  apps,
});

const taskOf = (state: TrackState, days: number, id = 'a') => {
  const found = state.apps.find((a) => a.id === id) as Application;
  const task = jobTask(state, found, DAY + days);
  return task && [task.step, task.due - DAY];
};

describe('what an application asks for next', () => {
  it('is to send it while it is only ready', () => {
    const state = withApps(app('a', 'ready'));
    expect(taskOf(state, 3)).toEqual(['send', 0]);
    moveJob(state, 'a', 'applied', on(3));
    // It is dated the day it went out, and the day it was ready is kept.
    expect(state.apps[0]).toMatchObject({ st: 'applied', d: on(3) });
    expect(state.jobs['a'].ev).toEqual([{ d: on(0), k: 'ready' }]);
    expect(taskOf(state, 3)).toEqual(['write', 3 + FOLLOW_UP_DAYS]);
  });

  it('is to write after a week, once more, then to close it', () => {
    const state = withApps(app('a'));
    expect(taskOf(state, 1)).toEqual(['write', 7]);
    wroteToThem(state, 'a', on(8));
    expect(taskOf(state, 8)).toEqual(['write', 15]);
    wroteToThem(state, 'a', on(15));
    expect(taskOf(state, 15)).toEqual(['close', 15 + CLOSE_DAYS]);
    moveJob(state, 'a', 'noreply', on(29));
    expect(taskOf(state, 29)).toBeNull();
  });

  it('is to answer a reply, then to ask again a week later', () => {
    const state = withApps(app('a'));
    moveJob(state, 'a', 'replied', on(4));
    expect(taskOf(state, 6)).toEqual(['answer', 4]);
    wroteToThem(state, 'a', on(6));
    expect(taskOf(state, 6)).toEqual(['write', 13]);
  });

  it('is the interview, then a thank-you', () => {
    const state = withApps(app('a'));
    moveJob(state, 'a', 'interview', on(4));
    expect(state.apps[0].iv).toBe(true);
    expect(taskOf(state, 4)).toEqual(['set-date', 4]);
    setJobTrack(state, 'a', (track) => (track.nx = on(10)));
    expect(taskOf(state, 4)).toEqual(['interview', 10]);
    expect(taskOf(state, 10)).toEqual(['interview', 10]);
    expect(taskOf(state, 11)).toEqual(['thank', 10]);
    wroteToThem(state, 'a', on(11));
    expect(taskOf(state, 11)).toEqual(['write', 18]);
  });

  it('waits for the day the learner set, until the next change', () => {
    const state = withApps(app('a'));
    setJobTrack(state, 'a', (track) => (track.nx = on(20)));
    expect(taskOf(state, 9)).toEqual(['write', 20]);
    moveJob(state, 'a', 'offer', on(9));
    expect(taskOf(state, 9)).toEqual(['decide', 9]);
  });

  it('also works for one saved before there was a follow-up', () => {
    expect(taskOf(withApps(app('a', 'interview')), 5)).toEqual(['set-date', 0]);
    expect(taskOf(withApps(app('a', 'rejected')), 5)).toBeNull();
  });
});

describe('the list of what to do', () => {
  it('puts people who wait first, and shows an interview two days ahead', () => {
    const state = withApps(
      app('old', 'applied', on(-30)),
      app('ready', 'ready', on(-1)),
      app('new', 'applied', on(-1)),
      app('talk', 'interview'),
      app('later', 'interview'),
      app('answer', 'replied'),
      app('gone', 'noreply'),
    );
    state.jobs['talk'] = { nx: on(2) };
    state.jobs['later'] = { nx: on(3) };
    const { now, later } = jobTasks(state, DAY);
    const ids = (tasks: readonly JobTask[]) => tasks.map((t) => t.app.id);
    expect(ids(now)).toEqual(['talk', 'answer', 'ready', 'old']);
    expect(ids(later)).toEqual(['later', 'new']);
  });

  it('groups the statuses', () => {
    const all: ApplicationStatus[] = [
      'ready',
      'applied',
      'replied',
      'interview',
      'offer',
      'rejected',
      'noreply',
    ];
    expect(all.map(jobStage)).toEqual([
      'send',
      'waiting',
      'replies',
      'replies',
      'replies',
      'closed',
      'closed',
    ]);
  });
});

describe('the history', () => {
  const kinds = (state: TrackState) =>
    jobHistory(state, state.apps[0]).map((m) => `${m.kind} ${m.day}`);

  it('tells it in order, the same day too', () => {
    const state = withApps(app('a', 'ready'));
    moveJob(state, 'a', 'applied', on(0));
    moveJob(state, 'a', 'replied', on(0));
    moveJob(state, 'a', 'interview', on(0));
    expect(kinds(state)).toEqual(
      ['ready', 'sent', 'replied', 'interview'].map((k) => `${k} ${on(0)}`),
    );
  });

  it('forgets a step taken back on the same day, not one from before', () => {
    const state = withApps(app('a'));
    moveJob(state, 'a', 'replied', on(2));
    moveJob(state, 'a', 'rejected', on(5));
    moveJob(state, 'a', 'replied', on(5));
    expect(kinds(state)).toEqual([`sent ${on(0)}`, `replied ${on(2)}`]);
    moveJob(state, 'a', 'rejected', on(6));
    moveJob(state, 'a', 'replied', on(9));
    expect(kinds(state)).toHaveLength(4);
  });

  it('goes back to ready, with its day, when it was not sent after all', () => {
    const state = withApps(app('a', 'ready'));
    moveJob(state, 'a', 'applied', on(3));
    moveJob(state, 'a', 'ready', on(3));
    expect(state.apps[0]).toMatchObject({ st: 'ready', d: on(0) });
    expect(state.jobs).toEqual({});
  });

  it('lets a day be corrected, or a moment go', () => {
    const state = withApps(app('a'));
    moveJob(state, 'a', 'replied', on(6));
    changeMoment(state, 'a', 0, on(4));
    changeMoment(state, 'a', null, on(-1));
    expect(kinds(state)).toEqual([`sent ${on(-1)}`, `replied ${on(4)}`]);
    changeMoment(state, 'a', 0, null);
    expect(kinds(state)).toEqual([`sent ${on(-1)}`]);
  });
});

describe('what is kept about an application', () => {
  it('goes with it, and nothing else does', () => {
    const state = withApps(app('a'), app('b'));
    for (const id of ['a', 'b']) {
      wroteToThem(state, id, on(1));
      state.jt[jobTextKey(id, 'letter')] = 'Dear team';
    }
    removeJob(state, 'a');
    expect(state.apps.map((x) => x.id)).toEqual(['b']);
    expect(Object.keys(state.jobs)).toEqual(['b']);
    expect(Object.keys(state.jt)).toEqual(['b:letter']);
  });

  it('is checked like the rest of a backup', () => {
    const state = normalizeState({
      jobs: {
        a: {
          u: 'javascript:alert(1)',
          nx: 'soon',
          who: '  Sam  ',
          cv: '',
          ev: [
            { d: on(1), k: 'wrote', extra: 1 },
            { d: on(1), k: 'danced' },
            { d: 'x', k: 'wrote' },
          ],
        },
        b: { u: 'http://example.com' },
        c: 'text',
      },
      jt: {
        'a:letter': 'x'.repeat(JOB_TEXT_MAX + 5),
        'a:notes': '   ',
        'a:secret': 'no such text',
        ':ad': 'no application',
        ad: 'neither',
        'b:ad': 7,
      },
    });
    expect(state.jobs).toEqual({
      a: { who: 'Sam', ev: [{ d: on(1), k: 'wrote' }] },
    });
    expect(Object.keys(state.jt)).toEqual(['a:letter']);
    expect(state.jt['a:letter']).toHaveLength(JOB_TEXT_MAX);
  });

  it('keeps the latest events when there are too many', () => {
    const state = withApps(app('a'));
    for (let i = 0; i <= JOB_EVENTS_MAX; i++) wroteToThem(state, 'a', on(i));
    expect(state.jobs['a'].ev).toHaveLength(JOB_EVENTS_MAX);
    expect(state.jobs['a'].ev?.at(-1)?.d).toBe(on(JOB_EVENTS_MAX));
  });
});

describe('a link as it is pasted', () => {
  it('gets its https, and is refused when a page may not open it', () => {
    expect(jobLink(' https://jobs.example.com/1?ref=a ')).toBe(
      'https://jobs.example.com/1?ref=a',
    );
    expect(jobLink('example.com/jobs/1')).toBe('https://example.com/jobs/1');
    for (const bad of [
      '',
      'http://example.com',
      'javascript:alert(1)',
      'data:text/html,x',
      'two words.com',
      'nowhere',
      'https://user:pass@example.com',
      'mailto:sam@example.com',
    ]) {
      expect(jobLink(bad), bad).toBeNull();
    }
  });
});

describe('the message to start from', () => {
  const task = (state: TrackState, days: number) =>
    jobTask(state, state.apps[0], DAY + days) as JobTask;

  it('asks about the application, in French or in English', () => {
    const state = withApps(app('a', 'applied', '2027-02-01'));
    const french = followUpMessage(task(state, 40), 'fr');
    expect(french).toContain('Le 1er février');
    expect(french).toContain('« Developer »');
    const english = followUpMessage(task(state, 40), 'en');
    expect(english).toContain('On 1 February, I applied to Company a');
  });

  it('says thank you after an interview, and does without a role', () => {
    const state = withApps({ ...app('a', 'interview'), role: '' });
    state.jobs['a'] = { nx: on(3) };
    const words = followUpMessage(task(state, 4), 'en');
    expect(words).toContain('Thank you for the interview on 7 January.');
    expect(words).not.toContain('position');
  });
});
