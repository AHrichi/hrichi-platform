import {
  gateChecks,
  gatesDue,
  isoDay,
  PHASES_MAX,
  phasesOf,
  planSkills,
} from '@ah/products/studytrack/domain';
import {
  card,
  dialog,
  field,
  fill,
  type Screen,
  toast,
} from '../testing/open-form';
import { openScreen, settle, text } from '../testing/open-screen';

beforeEach(() => localStorage.clear());

const phases = ({ store }: Screen) => phasesOf(store.state());
const names = (screen: Screen) => phases(screen).map((p) => p.name);
const order = (screen: Screen, at: number) =>
  planSkills(screen.store.state(), phases(screen)[at - 1].n).map((s) => s.n);
const days = ({ store }: Screen) =>
  gatesDue(store.state()).map((gate) => isoDay(gate.day));
const effect = (screen: Screen) =>
  text(dialog(screen)?.querySelector('.effect'));
const alert = (screen: Screen) =>
  text(dialog(screen)?.querySelector('[role="alert"]'));

async function tick(screen: Screen, label: RegExp) {
  field(screen, label).click();
  await settle(screen.harness);
}

/** Adds "AI quality" after phase 3, with Azure in it. */
async function add(screen: Screen) {
  await screen.press(/^Add a phase/);
  await fill(screen, /^Name/, 'AI quality');
  await fill(screen, /^When in the plan/, '3');
  await fill(screen, /^Gate date/, '2027-06-13');
  await tick(screen, /^#21 /);
}

describe('changing the phases in the app (ADR-0076)', () => {
  it('adds one with its name, its turn, its gate, skills and a check', async () => {
    const screen = await openScreen('/plan');
    const { press, store, root, harness } = screen;
    await press(/^Add a phase/);
    // Nothing is saved without a name, and the form says so.
    await press(/^Add it/);
    expect(alert(screen)).toBe('Give the phase a name.');
    await press(/^Cancel/);

    await add(screen);
    expect(effect(screen)).toContain('Phase 4 would hold 20 h.');
    await fill(screen, /^A check of your own/, 'Show the eval report');
    await press(/^Add check/);
    expect(field(screen, /^A check of your own/).value).toBe('');
    // One written and not added yet is saved too.
    await fill(screen, /^A check of your own/, 'Explain one failure');
    await press(/^Add it/);

    expect(dialog(screen)).toBeNull();
    expect(toast(screen)).toContain('Phase 4, AI quality, added');
    expect(names(screen)).toEqual([
      'Hireable core',
      'Proof',
      'AI edge',
      'AI quality',
      'Stronger in the job',
    ]);
    expect(order(screen, 3)).toEqual([1, 16, 35]);
    expect(order(screen, 4)).toEqual([21]);
    expect(days(screen)[3]).toBe('2027-06-13');
    const shown = card(screen, 'Phase 4');
    expect(text(shown)).toContain('Show the eval report');
    expect(text(shown)).toContain('Explain one failure');
    expect(text(card(screen, 'Your changes to the plan'))).toContain(
      'Phases you addedAI quality',
    );

    // A tick on the learner's own check is kept with it.
    const box = Array.from(shown?.querySelectorAll('st-check') ?? []).find(
      (c) => text(c).includes('eval report'),
    );
    box?.querySelector('input')?.click();
    await settle(harness);
    const [check] = Object.values(store.state().ck);
    expect(check.d).toBeTruthy();

    // Every view draws with five phases.
    for (const url of ['/today', '/week', '/progress', '/roadmap', '/learn']) {
      await harness.navigateByUrl(url);
      await settle(harness);
      expect(
        root.querySelector('st-metro svg')?.getAttribute('aria-label'),
      ).toContain('5 phases');
    }
    await harness.navigateByUrl('/progress');
    await settle(harness);
    expect(text(root.querySelector('st-progress'))).toContain(
      'Gate 5 Stronger in the job',
    );
  });

  it('undoes it', async () => {
    const screen = await openScreen('/plan');
    await add(screen);
    await screen.press(/^Add it/);
    await screen.press(/^Undo/, screen.root.querySelector('.toast'));
    expect(names(screen)).toHaveLength(4);
    expect(order(screen, 3)).toEqual([1, 16, 21, 35]);
    expect(screen.store.state().re).toBeNull();
  });

  it('suggests a day for each turn, and refuses one out of order', async () => {
    const screen = await openScreen('/plan');
    await screen.press(/^Add a phase/);
    // It opens at the end, where it delays nothing.
    expect(field(screen, /^When in the plan/).value).toBe('4');
    expect(field(screen, /^Gate date/).value).toBe('2027-09-19');
    expect(text(dialog(screen))).not.toContain('Move the later gates');
    await fill(screen, /^When in the plan/, '3');
    expect(field(screen, /^Gate date/).value).toBe('2027-07-04');
    await fill(screen, /^Gate date/, '2027-08-30');
    expect(alert(screen)).toContain(
      'Stronger in the job has its gate on 22 Aug.',
    );
    await fill(screen, /^Name/, 'Late');
    await screen.press(/^Add it/);
    expect(dialog(screen)).not.toBeNull();
    await tick(screen, /^Move the later gates/);
    await screen.press(/^Add it/);
    expect(days(screen).slice(3)).toEqual(['2027-08-30', '2027-10-18']);
  });

  it('renames one, and changes its turn and its checks', async () => {
    const screen = await openScreen('/plan');
    await screen.press(/^Change phase 3/);
    expect(field(screen, /^Name/).value).toBe('AI edge');
    // Saved as it was, it changes and says nothing.
    await screen.press(/^Save/, dialog(screen));
    expect(screen.store.toast()).toBeNull();

    await screen.press(/^Change phase 3/);
    await fill(screen, /^Name/, 'AI first');
    await screen.press(/^Take out: Sketch a system design/);
    await screen.press(/^Save/, dialog(screen));
    expect(toast(screen)).toContain('Phase 3 changed');
    expect(text(card(screen, 'Phase 3 · AI first'))).not.toContain(
      'Sketch a system design',
    );
    // Only the name and the check are kept: the plan's dates stay its own.
    expect(screen.store.state()).toMatchObject({
      ph: { 3: { name: 'AI first' } },
      off: { '3-2': 1 },
      re: null,
    });

    await screen.press(/^Change phase 3/);
    await screen.press(/^Put back: Sketch a system design/);
    await fill(screen, /^When in the plan/, '4');
    await screen.press(/^Save/, dialog(screen));
    expect(toast(screen)).toContain('Phase 4 changed');
    expect(names(screen)).toEqual([
      'Hireable core',
      'Proof',
      'Stronger in the job',
      'AI first',
    ]);
    expect(
      gateChecks(screen.store.state(), { n: 3 }).map((c) => c.id),
    ).toContain('3-2');
  });

  it('removes one, and says where its skills go', async () => {
    const screen = await openScreen('/plan');
    await screen.press(/^Change phase 3/);
    await screen.press(/^Remove this phase/);
    expect(text(dialog(screen)?.querySelector('h2'))).toBe(
      'Remove this phase?',
    );
    expect(document.activeElement?.tagName).toBe('SELECT');
    expect(text(dialog(screen))).toContain(
      'Proof then has its gate on Sun 16 May',
    );
    await screen.press(/^Keep it/);
    expect(field(screen, /^Name/).value).toBe('AI edge');

    await screen.press(/^Remove this phase/);
    await fill(screen, /^Move its skills to/, '4');
    expect(text(dialog(screen))).not.toContain('then has its gate');
    await screen.press(/^Remove the phase/);
    expect(toast(screen)).toContain(
      'AI edge removed · its skills are in Stronger in the job',
    );
    expect(names(screen)).toHaveLength(3);
    expect(order(screen, 3)).toEqual([1, 16, 21, 35, 39, 7, 19, 20, 17]);
    expect(text(card(screen, 'Your changes to the plan'))).toContain(
      'Phases you removedAI edge',
    );
  });

  it('goes back to the plan as built', async () => {
    const screen = await openScreen('/plan');
    await add(screen);
    await screen.press(/^Add it/);
    await screen.press(/^Back to the built-in plan/);
    await screen.press(/^Use the built-in plan/);
    expect(names(screen)).toHaveLength(4);
    expect(card(screen, 'Your changes to the plan')).toBeUndefined();
  });

  it('stops offering more at the most a plan may have', async () => {
    const screen = await openScreen('/plan');
    screen.store.commit((s) => {
      for (let i = phasesOf(s).length; i < PHASES_MAX; i++)
        s.ph[10_000 + i] = { name: `More ${i}`, o: i + 1 };
    });
    await settle(screen.harness);
    const buttons = Array.from(screen.root.querySelectorAll('button'), text);
    expect(buttons).toContain('Add a skill');
    expect(buttons).not.toContain('Add a phase');
  });
});
