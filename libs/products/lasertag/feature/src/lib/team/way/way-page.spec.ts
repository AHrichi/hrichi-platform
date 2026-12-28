import { TestBed } from '@angular/core/testing';
import { RouterTestingHarness } from '@angular/router/testing';
import { FIRST_VENUE_SLUG } from '@ah/products/lasertag/domain';
import {
  type Aspect,
  readyMade,
  WAY,
} from '@ah/products/lasertag/domain/arena';
import { FIRST_VENUE_SEED } from '@ah/products/lasertag/server';
import { BarqSession } from '../../state/barq-session';
import {
  announced,
  managerElsewhere,
  page,
  press,
  seen,
  shows,
} from '../../testing/evenings';
import { asManager, setupBarq, signUpHere } from '../../testing/fake-backend';

/** Saturday 1 May 2027, eleven in the morning at the venue. */
beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2027-05-01T10:00:00Z') });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const STEPS = WAY.reduce((sum, phase) => sum + phase.steps.length, 0);

const all = (h: RouterTestingHarness, selector: string) => [
  ...(h.routeNativeElement?.querySelectorAll<HTMLElement>(selector) ?? []),
];
/** "7 of 33 steps done", the first number. */
const done = (h: RouterTestingHarness) =>
  Number(new RegExp(`(\\d+) of ${STEPS} steps done`).exec(page(h))?.[1]);
/** The line of one step, in whichever stage it is. */
const step = (h: RouterTestingHarness, label: string) => {
  const found = all(h, '.checks > li').find((li) =>
    seen(li)
      .replace(/^[○✓] ?/, '')
      .startsWith(label),
  );
  if (!found) throw new Error(`No step ${label}`);
  return found;
};
/** The kinds of steps to show; the menu has an "Events" of its own. */
const kind = (h: RouterTestingHarness, label: string) => {
  const found = all(h, 'ah-segmented-control button').find(
    (b) => seen(b) === label,
  );
  if (!found) throw new Error(`No kind ${label}`);
  return found;
};
const only = (h: RouterTestingHarness, label: string) => {
  kind(h, label).click();
  h.detectChanges();
};
const tick = (h: RouterTestingHarness, label: string) => {
  step(h, label).querySelector('input')?.click();
  h.detectChanges();
};

describe('from start to finish', () => {
  it('says the next step, and goes on once it is ticked', async () => {
    const { service, token } = await asManager();
    const h = await RouterTestingHarness.create('/staff/way');
    await shows(h, 'Stage 1 of 6');
    const before = done(h);
    const first = seen(all(h, '.next strong')[0]);
    expect(step(h, first).querySelector('input')?.checked).toBe(false);

    tick(h, first);
    await vi.waitFor(() => {
      h.detectChanges();
      expect(done(h)).toBe(before + 1);
    });
    expect(seen(all(h, '.next strong')[0])).not.toBe(first);
    expect(seen(step(h, first))).toContain('Done on Sat 1 May');
    const { checks } = await service.venue(token, FIRST_VENUE_SLUG);
    expect(Object.keys(checks)).toEqual([WAY[0].steps[0].id]);

    // The same list as the Venue page's: ticked here, ticked there.
    tick(h, first);
    await vi.waitFor(() => {
      h.detectChanges();
      expect(done(h)).toBe(before);
    });
  }, 20_000);

  it('ticks by itself what it can see', async () => {
    const v = await asManager(undefined, { venue: FIRST_VENUE_SEED });
    const h = await RouterTestingHarness.create('/staff/way');
    await shows(h, 'Stage 1 of 6');
    const mark = (label: string) => seen(step(h, label).querySelector('.mark'));
    const plan = 'A first arena, drawn and saved';
    expect(mark(plan)).toBe('○');
    expect(step(h, plan).querySelector('input')).toBeNull();
    // Numbers on a list are not kits: nobody has built one.
    expect(done(h)).toBe(0);

    // Two kits say they work, one evening is played, one arena is saved.
    await h.navigateByUrl('/staff/venue#kits');
    await press(h, 'Kit 01 is built');
    await press(h, 'Kit 02 is built');
    await shows(h, '10 kits are still to build.');
    await v.service.saveArena(v.token, FIRST_VENUE_SLUG, {
      plan: readyMade('starter').plan,
    });
    await v.service.setLaunch(v.token, FIRST_VENUE_SLUG, { features: [] });
    await announced(v, v.token, { kind: 'demo' });
    vi.setSystemTime(new Date('2027-05-09T10:00:00Z'));
    await h.navigateByUrl('/staff/way');
    await shows(h, `3 of ${STEPS} steps done`);
    expect(mark(plan)).toBe('✓');
    expect(page(h)).toContain('The app ticks this one.');
    only(h, 'Gear');
    expect(mark('Two kits ready')).toBe('✓');
    expect(mark('Six kits ready')).toBe('○');
    only(h, 'Events');
    expect(mark('An evening with friends, played')).toBe('✓');
  }, 20_000);

  it('follows one kind of step from its start to its finish', async () => {
    await asManager();
    const h = await RouterTestingHarness.create('/staff/way');
    await shows(h, 'Stage 1 of 6');
    // Only the stage to work on is unfolded.
    const unfolded = () =>
      all(h, '.stage .ah-fold-toggle').filter(
        (b) => b.getAttribute('aria-expanded') === 'true',
      ).length;
    expect(unfolded()).toBe(1);

    only(h, 'Gear');
    const gear = WAY.flatMap((p) =>
      p.steps.map((s): Aspect => s.aspect),
    ).filter((a) => a === 'gear');
    await vi.waitFor(() => {
      h.detectChanges();
      expect(all(h, '.checks > li')).toHaveLength(gear.length);
    });
    expect(unfolded()).toBe(all(h, '.stage').length);
    // Each step says where it is done.
    const guide = all(h, '.checks a').find((a) =>
      a.getAttribute('href')?.startsWith('/staff/guides/'),
    );
    expect(guide).toBeTruthy();

    // A number at the top goes to its stage, with everything in it.
    const [, , third] = all(h, '.stages button');
    third.click();
    h.detectChanges();
    await shows(
      h,
      'A small arena, six kits, and people who tell you the truth.',
    );
    expect(seen(document.activeElement)).toContain('Evenings with friends');
    expect(all(h, '#stage-friends .checks > li')).toHaveLength(
      WAY[2].steps.length,
    );
  }, 20_000);

  it('is read by the whole team, and ticked by its managers', async () => {
    const v = setupBarq();
    const boss = await managerElsewhere(v);
    await signUpHere('helper_1');
    await v.service.addStaff(boss, FIRST_VENUE_SLUG, {
      handle: 'helper_1',
      role: 'game-master',
    });
    await TestBed.inject(BarqSession).refresh();
    const h = await RouterTestingHarness.create('/staff/way');
    await shows(h, 'Stage 1 of 6');
    const boxes = all(h, '.checks input') as HTMLInputElement[];
    expect(boxes.length).toBeGreaterThan(0);
    expect(boxes.every((b) => b.disabled)).toBe(true);
    // Reading one kind of step is for everyone.
    expect(kind(h, 'Gear')).toHaveProperty('disabled', false);
  }, 20_000);
});
