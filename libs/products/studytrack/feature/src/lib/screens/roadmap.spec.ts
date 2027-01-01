import { TestBed } from '@angular/core/testing';
import { planSkills } from '@ah/products/studytrack/domain';
import { StudyActions } from '../state/study-actions';
import { openScreen, parts, settle, text } from '../testing/open-screen';

const DAY = '2026-12-29';

/** A stop of the map by its name, and its connections in words. */
function stop(root: HTMLElement, name: string) {
  const button = Array.from(
    root.querySelectorAll<HTMLButtonElement>('ah-route-map .stop'),
  ).find((b) => text(b.querySelector('.name')) === name);
  if (!button) throw new Error(`no stop ${name}`);
  const ties = button.getAttribute('aria-describedby');
  return {
    button,
    ties: ties ? text(document.getElementById(ties)) : '',
    note: text(button.querySelector('.note')),
  };
}

const heading = (root: HTMLElement) =>
  text(root.querySelector('st-roadmap ah-route-map .detail h3'));

beforeEach(() => localStorage.clear());

describe('the Roadmap', () => {
  it('draws every skill of the plan in order, each phase up to its gate', async () => {
    const { root } = await openScreen('/roadmap');
    const lines = Array.from(root.querySelectorAll('ah-route-map .line'));
    expect(lines.map((l) => text(l.querySelector('h3')))).toEqual([
      'Hireable core',
      'Proof',
      'AI edge',
      'Stronger in the job',
    ]);
    expect(
      lines.map((l) => Array.from(l.querySelectorAll('.stop .name')).map(text)),
    ).toEqual([
      ['Angular by hand', 'Java + Spring Boot', 'SQL', 'Gate 1'],
      ['Docker', 'Tests + CI/CD', 'Shop app', 'Gate 2'],
      ['Python', 'AI agents', 'Azure', 'System design', 'Gate 3'],
      ['React', 'Security', 'Queues', 'Design in depth', 'MCP', 'Gate 4'],
    ]);
    // Where you are, and when the next ones come.
    expect(text(root.querySelector('.stop[aria-current] .name'))).toBe(
      'Angular by hand',
    );
    expect(stop(root, 'Java + Spring Boot').note).toBe('85 h, from 8 Jan');
  });

  it('says in words what the drawn links show', async () => {
    const { root } = await openScreen('/roadmap');
    expect(stop(root, 'Java + Spring Boot').ties).toBe(
      'Builds on: Angular by hand. Opens: SQL, Docker, Tests + CI/CD, Python, Security.',
    );
    expect(stop(root, 'MCP').ties).toBe('Builds on: AI agents.');
  });

  it('opens a stop: what to learn, materials, practice and the finish line', async () => {
    const { harness, root, store, press } = await openScreen('/roadmap');
    stop(root, 'Java + Spring Boot').button.click();
    await settle(harness);
    expect(heading(root)).toBe('#14 Java and Spring Boot');
    const guide = root.querySelector('st-skill-guide');
    expect(text(guide)).toContain(
      'Finish it and you can apply as Angular / Spring Boot Developer (+ an API of your own), once you finish #36 Angular by hand too.',
    );
    const folds = Array.from(guide?.querySelectorAll('details') ?? []);
    expect(folds.map((d) => text(d.querySelector('summary')))).toEqual([
      expect.stringMatching(/^What to learn \d+$/),
      expect.stringMatching(/^Materials \d+$/),
      'Where to practise',
      expect.stringMatching(/^What you should be able to do 0 of \d+$/),
    ]);
    for (const fold of folds) {
      expect(fold.querySelectorAll('li, p, input').length).toBeGreaterThan(0);
    }

    // Ticked here, kept with the tracker.
    guide?.querySelector<HTMLInputElement>('st-finish-line input')?.click();
    await settle(harness);
    expect(store.state().can).toEqual({ '14-0': DAY });
    expect(text(folds[3].querySelector('summary'))).toMatch(/ 1 of \d+$/);

    // On to a skill it opens, with the focus on its name.
    await press(/^#3 SQL/, guide);
    expect(heading(root)).toMatch(/^#3 /);
    expect(text(document.activeElement)).toMatch(/^#3 /);
  });

  it('opens the gate a link asks for, and ticks its checks', async () => {
    const { harness, root } = await openScreen('/roadmap?stop=gate-1');
    expect(heading(root)).toBe('Gate 1, Hireable core');
    expect(stop(root, 'Gate 1').note).toBe('14 Mar, 0 of 4');
    root.querySelector<HTMLInputElement>('st-gate-checks input')?.click();
    await settle(harness);
    expect(stop(root, 'Gate 1').note).toBe('14 Mar, 1 of 4');
  });

  it('moves the job title with every skill finished', async () => {
    const { harness, root, store } = await openScreen('/roadmap');
    const actions = TestBed.inject(StudyActions);
    const titles = () =>
      Array.from(root.querySelectorAll('.titles p')).map(parts);
    const rung = () =>
      text(root.querySelector('st-title-ladder [aria-current] .title'));
    expect(titles()).toEqual([
      ['You can apply as', 'Angular Developer'],
      ['Next, when you finish #36 Angular by hand', '+ ready for live coding'],
    ]);
    expect(root.querySelectorAll('st-title-ladder .stair')).toHaveLength(9);

    actions.toggleDone(36);
    await settle(harness);
    expect(titles()).toEqual([
      ['You can apply as', 'Angular Developer', '+ ready for live coding'],
      [
        'Next, when you finish #14 Java + Spring Boot',
        'Angular / Spring Boot Developer',
        '+ an API of your own',
      ],
    ]);
    expect(rung()).toContain('Angular Developer');

    actions.toggleDone(14);
    await settle(harness);
    expect(rung()).toContain('Angular / Spring Boot Developer');
    expect(text(root.querySelector('.stop[aria-current] .name'))).toBe('SQL');

    // Everything finished: the last title, and nothing after it.
    store.commit((s) => {
      for (const { n } of planSkills(s)) s.done[n] = DAY;
    });
    await settle(harness);
    expect(titles()).toEqual([
      ['You can apply as', 'AI Product Engineer', '+ tools other apps can use'],
    ]);
  });

  it('draws the week beside the plan, until there is a job', async () => {
    const { harness, root } = await openScreen('/roadmap');
    const actions = TestBed.inject(StudyActions);
    actions.logPlanned(40, 0.5);
    actions.addApplication({
      day: DAY,
      company: 'Example',
      role: 'Developer',
      channel: 'referral',
      status: 'applied',
    });
    await settle(harness);
    const loop = Array.from(
      root.querySelectorAll('st-weekly-loop li .words'),
    ).map((station) => parts(station).slice(0, 2));
    expect(loop).toEqual([
      ['French and English', '0.5 of 1.25 h this week'],
      ['Interview practice', '0 of 1.25 h this week'],
      ['Applications', '1 of 3 sent this week'],
      ['Interviews', 'None yet'],
    ]);

    actions.gotJob();
    await settle(harness);
    expect(root.querySelector('st-weekly-loop')).toBeNull();
  });

  it('puts a skill brought back where the form says: the last phase, at its end', async () => {
    const { harness, root, store, press } = await openScreen('/roadmap');
    await press(/^Parked/);
    await press(/^Bring back #11 /);
    await press(/^Bring it back/);
    const last = Array.from(
      root.querySelectorAll('ah-route-map .line:last-child .stop .name'),
    ).map(text);
    expect(last).toEqual([
      'React',
      'Security',
      'Queues',
      'Design in depth',
      'MCP',
      'Evals',
      'Gate 4',
    ]);
    expect(text(root.querySelector('.toast'))).toContain(
      '#11 is back, in phase 4',
    );
    store.undo();
    await settle(harness);
    expect(root.querySelectorAll('ah-route-map .stop')).toHaveLength(19);
  });
});
