import { planSkills } from '@ah/products/studytrack/domain';
import { openScreen, settle, text } from '../testing/open-screen';

beforeEach(() => localStorage.clear());

type Screen = Awaited<ReturnType<typeof openScreen>>;

const dialog = ({ root }: Screen) =>
  root.querySelector<HTMLDialogElement>('dialog[open]');

/** A field of the open form, by its label. */
function field(screen: Screen, label: RegExp) {
  const found = Array.from(
    dialog(screen)?.querySelectorAll('label') ?? [],
  ).find((l) => label.test(text(l)));
  const control = found?.querySelector<HTMLInputElement | HTMLSelectElement>(
    'input, select',
  );
  if (!control) throw new Error(`no field ${label}`);
  return control;
}

async function fill(screen: Screen, label: RegExp, value: string) {
  const control = field(screen, label);
  control.value = value;
  control.dispatchEvent(new Event('input', { bubbles: true }));
  control.dispatchEvent(new Event('change', { bubbles: true }));
  await settle(screen.harness);
}

const order = ({ store }: Screen, phase: 1 | 2 | 3 | 4) =>
  planSkills(store.state(), phase).map((s) => s.n);
const toast = ({ root }: Screen) => text(root.querySelector('.toast'));
const card = ({ root }: Screen, heading: string) =>
  Array.from(root.querySelectorAll('st-fold-card')).find((c) =>
    text(c.querySelector('.fold')).startsWith(heading),
  );

describe('changing the plan in the app', () => {
  it('moves a skill to another phase, says what that does, and undoes', async () => {
    const screen = await openScreen('/plan');
    const { press, store, root } = screen;
    await press(/^Move #21 /);
    expect(text(dialog(screen)?.querySelector('h2'))).toBe('Move this skill');
    expect(text(dialog(screen))).toContain('#21 Cloud: Azure basics');
    // It opens where the skill is: nothing would change yet.
    expect(field(screen, /^Phase/).value).toBe('3');
    expect(field(screen, /^When in the phase/).value).toBe('16');
    expect(text(dialog(screen)?.querySelector('.effect'))).toContain('as now');

    await press(/^Move it/);
    expect(store.toast()).toBeNull();

    await press(/^Move #21 /);
    await fill(screen, /^Phase/, '4');
    // In another phase it joins the end, until told otherwise.
    expect(field(screen, /^When in the phase/).value).toBe('17');
    expect(text(dialog(screen)?.querySelector('.effect'))).toContain(
      'Phase 4 would hold 140 h. Gate 4 projected',
    );
    await fill(screen, /^When in the phase/, '20');
    await press(/^Move it/);

    expect(dialog(screen)).toBeNull();
    // Its button went with it: the keyboard goes on from the view.
    expect(document.activeElement?.id).toBe('st-main');
    expect(order(screen, 3)).toEqual([1, 16, 35]);
    expect(order(screen, 4)).toEqual([39, 7, 19, 20, 21, 17]);
    expect(toast(screen)).toContain('#21 moved to phase 4');
    expect(text(card(screen, 'Your changes to the plan'))).toContain(
      'Moved#21 Cloud: Azure basics',
    );

    await press(/^Undo/, root.querySelector('.toast'));
    expect(order(screen, 3)).toEqual([1, 16, 21, 35]);
    expect(store.state().pos).toEqual({});
    expect(card(screen, 'Your changes to the plan')).toBeUndefined();
  });

  it('studies a skill earlier in its phase', async () => {
    const screen = await openScreen('/plan');
    await screen.press(/^Move #3 /);
    await fill(screen, /^When in the phase/, '0');
    await screen.press(/^Move it/);
    expect(order(screen, 1)).toEqual([3, 36, 14]);
    expect(toast(screen)).toContain('#3 changed');
  });

  it('brings a parked skill back into the phase chosen, with its hours', async () => {
    const screen = await openScreen('/plan');
    await screen.press(/^Bring back #11 /);
    expect(field(screen, /^Phase/).value).toBe('4');
    expect(field(screen, /^Hours/).value).toBe('35');
    await fill(screen, /^Phase/, '3');
    await fill(screen, /^When in the phase/, '16');
    await fill(screen, /^Hours/, '15');
    await screen.press(/^Bring it back/);
    expect(order(screen, 3)).toEqual([1, 16, 11, 21, 35]);
    expect(screen.store.model().estimate[11]).toBe(15);
    expect(toast(screen)).toContain('#11 is back, in phase 3');
  });

  it('adds a skill of their own, changes it, logs on it, and parks it', async () => {
    const screen = await openScreen('/plan');
    const { press, store, root, harness } = screen;
    await press(/^Add a skill/);
    // Nothing is saved without a name, and the form says so.
    await press(/^Add it/);
    expect(text(dialog(screen)?.querySelector('[role="alert"]'))).toBe(
      'Give the skill a name.',
    );
    expect(field(screen, /^Name/).getAttribute('aria-invalid')).toBe('true');
    await fill(screen, /^Name/, 'Kafka');
    await fill(screen, /^Hours/, '12');
    await fill(screen, /^Phase/, '2');
    await press(/^Add it/);
    expect(toast(screen)).toContain('Kafka added to phase 2');
    const n = order(screen, 2)[3];
    expect(store.model().estimate[n]).toBe(12);

    await press(/^Change Kafka/);
    await fill(screen, /^Name/, 'Kafka basics');
    await press(/^Save/, dialog(screen));
    expect(text(card(screen, 'Phase 2'))).toContain('Kafka basics');
    // Not studied yet, so it can go; with hours on it, only aside.
    await press(/^Change Kafka/);
    expect(text(dialog(screen))).toContain('Remove this skill');
    await press(/^Cancel/);
    store.commit((s) => {
      s.logs.push({ id: 'k', d: '2026-12-29', s: n, h: 1, n: '', at: 1 });
    });
    await settle(harness);
    await press(/^Change Kafka/);
    expect(text(dialog(screen))).not.toContain('Remove this skill');
    expect(text(dialog(screen))).toContain('can be parked but not removed');
    await press(/^Cancel/);

    // Every view draws with it, as the skill to study and on its own page.
    for (const url of ['/today', '/week', '/progress', '/roadmap', '/learn']) {
      await harness.navigateByUrl(url);
      await settle(harness);
      expect(text(root.querySelector('h2')).length).toBeGreaterThan(3);
    }
    await harness.navigateByUrl(`/learn?skill=${n}`);
    await settle(harness);
    expect(text(root.querySelector('st-skill-guide'))).toContain(
      "You added this skill, so you decide when it's finished.",
    );
    await press(/^Mark it finished/);
    expect(toast(screen)).toContain('Kafka basics marked done');
    expect(store.state().cards[0].q).toContain('main ideas of Kafka basics');
  });

  it('removes a skill that was never studied', async () => {
    const screen = await openScreen('/plan');
    await screen.press(/^Add a skill/);
    await fill(screen, /^Name/, 'Kafka');
    await screen.press(/^Add it/);
    await screen.press(/^Change Kafka/);
    await screen.press(/^Remove this skill/);
    expect(toast(screen)).toContain('Kafka removed');
    expect(screen.store.state()).toMatchObject({ own: {}, pos: {}, park: {} });
  });

  it('moves a gate, alone or with the later ones, and back', async () => {
    const screen = await openScreen('/plan');
    const { press, root, store } = screen;
    await press(/^Move Gate 3/);
    const date = () => field(screen, /^New target date/);
    expect(date().value).toBe('2027-05-16');
    await fill(screen, /^New target date/, '2027-08-29');
    expect(text(dialog(screen)?.querySelector('.error'))).toContain(
      'Gate 4 is on 22 Aug',
    );
    const use = () =>
      Array.from(dialog(screen)?.querySelectorAll('button') ?? []).find((b) =>
        text(b).startsWith('Use this date'),
      );
    expect(use()?.disabled).toBe(true);
    await fill(screen, /^New target date/, '2027-05-30');
    const later = field(screen, /^Move the later gates/) as HTMLInputElement;
    later.click();
    await settle(screen.harness);
    expect(text(dialog(screen)?.querySelector('.effect'))).toContain(
      'Gate 4: Sun 5 Sept',
    );
    await press(/^Use this date/);
    expect(toast(screen)).toContain('Gate 3 is on 30 May 2027 now');
    expect(text(card(screen, 'Phase 3'))).toContain('Gate 3 target Sun 30 May');
    expect(text(root.querySelector('.status'))).toContain(
      'target 5 Sept 2027, set by you',
    );

    await press(/^Back to the built-in plan/);
    await press(/^Use the built-in plan/);
    expect(store.model().targets.moved).toBe(false);
    expect(toast(screen)).toContain('your hours and ticks are kept');
  });
});
