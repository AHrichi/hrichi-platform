import { vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import {
  findMaterial,
  parkedSkills,
  PLAN_START,
  SKILLS,
  TARGET_END,
} from '@ah/products/studytrack/domain';
import { StudySession } from '../library/study-session';
import { StudyActions } from '../state/study-actions';
import { StudyUpdates } from '../state/study-updates';
import { openScreen, settle, text } from '../testing/open-screen';

beforeEach(() => localStorage.clear());

describe('Study Track screens', () => {
  it('shows a new version above the view, with Reload and Later', async () => {
    const { harness, root } = await openScreen('/today');
    expect(root.querySelector('.update')).toBeNull();

    const updates = TestBed.inject(StudyUpdates);
    const reload = vi.spyOn(updates, 'reload').mockResolvedValue();
    updates.state.set('ready');
    await settle(harness);
    const banner = root.querySelector('[role="status"] .update');
    expect(text(banner)).toContain('A new version of Study Track is ready');
    const [go, later] = Array.from(
      banner?.querySelectorAll('button') ?? [],
    ) as HTMLButtonElement[];
    go.click();
    expect(reload).toHaveBeenCalled();
    later.click();
    await settle(harness);
    expect(root.querySelector('.update')).toBeNull();
  });

  it("opens on today's plan and logs its hours in one tap", async () => {
    const { root, store, press } = await openScreen('/');
    expect(TestBed.inject(Router).url).toBe('/today');
    expect(text(root.querySelector('h1'))).toContain('Study track');
    expect(text(root.querySelector('h2'))).toContain('Today, Tue 29 Dec');
    expect(text(root)).toContain('Week 4 of 37');

    await press(/^Log 1.4 h/);
    expect(store.state().logs[0]).toMatchObject({ s: 36, h: 1.4 });
    expect(text(root.querySelector('.toast'))).toContain('Logged 1.4 h on #36');
    expect(text(root)).toContain("Today's planned hours are done");
  });

  it('opens each view with a key, and every view draws', async () => {
    const { harness, root } = await openScreen('/today');
    // Review comes last: there, the number keys grade a card.
    const titles: readonly (readonly [string, RegExp])[] = [
      ['2', /Week 4 of 37/],
      ['3', /Learn/],
      ['4', /The plan/],
      ['5', /On track|At risk|Behind/],
      ['6', /Job search/],
      ['8', /Roadmap/],
      ['1', /Today/],
      ['7', /Review/],
    ];
    for (const [key, title] of titles) {
      document.dispatchEvent(new KeyboardEvent('keydown', { key }));
      // A view loads on its first visit.
      await vi.waitFor(async () => {
        await settle(harness, 1);
        expect(text(root.querySelector('h2'))).toMatch(title);
      });
    }
  });

  it('folds a card, says where it stands, and remembers it', async () => {
    const { harness, root } = await openScreen('/today');
    const fold = root.querySelector('st-fold-card .fold') as HTMLButtonElement;
    expect(fold.getAttribute('aria-expanded')).toBe('true');
    fold.click();
    await settle(harness);
    expect(fold.getAttribute('aria-expanded')).toBe('false');
    expect(text(fold)).toContain('0 of 1.4 h done today');
    expect(localStorage.getItem('studytrack.fold')).toContain(
      'today:todays-plan',
    );
  });

  it('reviews a due card: say, see the answer, grade, and the next is scheduled', async () => {
    const { harness, root, store } = await openScreen('/review');
    expect(text(root)).toContain('No cards yet');

    const actions = TestBed.inject(StudyActions);
    actions.addCard(
      1,
      'What makes a class a sequence?',
      '__len__ and __getitem__',
    );
    // Due tomorrow: move the day on.
    store.today.set(PLAN_START + 2);
    await settle(harness);
    expect(text(root.querySelector('.tabs'))).toContain('Review 1 due');
    expect(text(root.querySelector('.question'))).toBe(
      'What makes a class a sequence?',
    );
    expect(root.querySelector('.answer')).toBeNull();

    // K: "I know it", which shows the answer.
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'k' }));
    await settle(harness);
    expect(text(root.querySelector('.answer'))).toContain('__len__');
    const grades = Array.from(
      root.querySelectorAll('.grades button'),
    ) as HTMLButtonElement[];
    expect(grades.map((b) => text(b))).toEqual([
      'Again tomorrow',
      'Hard 2 days',
      'Good 3 days',
      'Easy 16 days',
    ]);
    grades[2].click();
    await settle(harness);
    expect(store.state().cards[0]).toMatchObject({
      n: 1,
      ok: 1,
      due: '2027-01-02',
    });
    expect(text(root)).toContain('Done for today: 1 card reviewed.');
    expect(text(root.querySelector('.tabs'))).not.toContain('due');
  });

  it('opens the recall step on Log, and logs with what was recalled', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-29T09:00:00'));
    const { harness, root, store } = await openScreen('/today');
    const session = TestBed.inject(StudySession);
    const fluent = findMaterial(store.state(), 'fluent');
    if (!fluent) throw new Error('no Fluent Python');
    session.start(fluent, 'read');
    vi.setSystemTime(new Date('2026-12-29T09:20:00'));
    // The clock ticks on a real timer; pausing reads the time now.
    session.pause();
    session.wrapUp();
    await settle(harness);
    const dialog = root.querySelector('st-recall-dialog dialog');
    expect(text(dialog)).toContain('What do you remember?');
    const area = dialog?.querySelector('textarea') as HTMLTextAreaElement;
    area.value = 'The data model: dunder methods';
    area.dispatchEvent(new Event('input'));
    await settle(harness);
    const log = Array.from(dialog?.querySelectorAll('button') ?? []).find((b) =>
      text(b).includes('Log 0.35 h'),
    ) as HTMLButtonElement;
    log.click();
    await settle(harness);
    expect(store.state().logs.at(-1)?.r).toBe('The data model: dunder methods');
    expect(session.current()).toBeNull();
    vi.useRealTimers();
  });

  it('recalculates the dates from today, keeps the work done, and goes back', async () => {
    const { harness, root, store, press } = await openScreen('/progress');
    const button = (name: RegExp) =>
      Array.from(root.querySelectorAll('button')).find((b) =>
        name.test(text(b)),
      ) as HTMLButtonElement;
    const status = () => text(root.querySelector('.status'));
    // The plan's fourth week, with one hour logged in it.
    TestBed.inject(StudyActions).logSession({
      skill: 36,
      hours: 1,
      day: '2027-01-12',
      note: '',
      finishes: false,
    });
    store.today.set(PLAN_START + 23);
    await settle(harness);
    expect(status()).toContain('Behind');
    // Too slow for a date, and not "no hours logged".
    expect(status()).toContain(
      'at your 14-day pace: over ten years away · target 22 Aug 2027',
    );
    const logs = store.state().logs;

    await press(/^Recalculate my dates/);
    const dialog = root.querySelector('st-recalculate-dialog dialog');
    expect(text(dialog)).toContain('1 of 410 plan hours done');
    expect(text(dialog)).toContain(
      "At your last 14 days, 0.5 h a week on the plan's skills",
    );
    expect(text(dialog)).toContain('At your planned hours');
    // In the plan's own weeks, until another way is chosen.
    expect(text(dialog)).toContain(
      '22 h a week now, up to 30 h while you look for a job, then 10 h beside it',
    );
    // Four gates, each from its old date to a new one.
    const gates = Array.from(dialog?.querySelectorAll('.gates li') ?? []);
    expect(gates).toHaveLength(4);
    expect(text(gates[0])).toMatch(/Gate 1.*from 14 Mar.*to 28 Mar/);
    // Nothing is saved by looking.
    expect(store.state().re).toBeNull();

    // The same hours every week: at the real ones, the end is far away.
    await press(/^The same every week/, dialog);
    await press(/^Last 14 days/, dialog);
    expect(text(dialog)).toContain('New target date, Gate 4Sun 28 Jan 2035');
    // With the parked skills back, too far for a date to use.
    store.commit(
      (s) => {
        for (const skill of parkedSkills(s)) s.park[skill.n] = 0;
      },
      'All back',
      true,
    );
    await settle(harness);
    expect(text(dialog)).toContain('takes over ten years');
    expect(button(/^Use these dates/).disabled).toBe(true);
    store.undo();
    await settle(harness);

    await press(/^To keep 22 Aug/, dialog);
    await press(/^Use these dates/, dialog);
    expect(store.state().set).toMatchObject({ same: true });
    expect(store.state().logs).toEqual(logs);
    expect(store.model().targets.end).toBeLessThanOrEqual(TARGET_END);
    expect(status()).toContain('On track');
    expect(status()).toContain('recalculated 20 Jan');
    expect(text(root.querySelector('h2'))).toContain('On track');
    expect(text(root)).toContain('You recalculated these dates on 20 Jan');
    expect(text(root.querySelector('.toast'))).toContain(
      'New dates from today: Gate 4 is on',
    );

    await press(/^Recalculate my dates/);
    await press(/^Back to the plan's own dates/);
    expect(store.state().re).toBeNull();
    expect(status()).toContain('target 22 Aug 2027');
    // Undo brings the new dates back.
    store.undo();
    expect(store.model().targets.moved).toBe(true);
  });

  it('says finished once every skill is done, and offers no new dates', async () => {
    const { harness, root, store } = await openScreen('/today');
    const status = () => text(root.querySelector('.status'));
    expect(status()).toContain('Recalculate');
    store.commit((s) => {
      for (const skill of SKILLS) s.done[skill.n] = '2026-12-29';
    });
    await settle(harness);
    expect(status()).toMatch(
      /^Finished Every skill of the plan by 29 Dec 2026, about 8 months early/,
    );
    expect(status()).not.toContain('Recalculate');
    expect(text(root)).toContain('Every skill is finished');
    expect(text(root)).toContain('You can apply as AI Product Engineer');
  });

  it('shows device sync as off, with a way to turn it on', async () => {
    const { root } = await openScreen('/plan');
    expect(text(root.querySelector('.sync'))).toContain('Saved on this device');
    expect(text(root.querySelector('st-sync-panel'))).toContain(
      'Turn on device sync',
    );
  });
});
