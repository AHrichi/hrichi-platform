import { vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { SYNC_TRANSPORT } from '@ah/platform/sync';
import { SKILLS, START, TARGET_END } from '@ah/products/studytrack/domain';
import { allMaterials } from '@ah/products/studytrack/domain';
import { StudySession } from '../library/study-session';
import { StudyActions } from '../state/study-actions';
import { StudyStore } from '../state/study-store';
import { StudyUpdates } from '../state/study-updates';
import { STUDYTRACK_ROUTES } from '../studytrack.routes';

/** Waits for async work and renders: zoneless, so stability is explicit. */
async function settle(harness: RouterTestingHarness, rounds = 4) {
  for (let i = 0; i < rounds; i++) {
    await new Promise((resolve) => setTimeout(resolve, 0));
    await harness.fixture.whenStable();
    harness.fixture.detectChanges();
  }
}

const text = (el: Element | null) =>
  (el?.textContent ?? '').replace(/\s+/g, ' ');

async function open(url: string) {
  TestBed.configureTestingModule({
    providers: [
      provideRouter(STUDYTRACK_ROUTES),
      {
        provide: SYNC_TRANSPORT,
        useValue: { call: async () => ({ ok: false, code: 'NOT_CONFIGURED' }) },
      },
    ],
  });
  // The first Tuesday of the plan.
  TestBed.inject(StudyStore).today.set(START + 1);
  const harness = await RouterTestingHarness.create(url);
  await settle(harness);
  return harness;
}

beforeEach(() => localStorage.clear());

describe('Study Track screens', () => {
  it('shows a new version above the view, with Reload and Later', async () => {
    const harness = await open('/today');
    const root = harness.fixture.nativeElement as HTMLElement;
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
    const harness = await open('/');
    const root = harness.fixture.nativeElement as HTMLElement;
    expect(TestBed.inject(Router).url).toBe('/today');
    expect(text(root.querySelector('h1'))).toContain('Study track');
    expect(text(root.querySelector('h2'))).toContain('Today, Tue 8 Dec');
    expect(text(root)).toContain('Week 1 of 37');

    const log = [...root.querySelectorAll('button')].find((b) =>
      /Log 5 h/.test(b.textContent ?? ''),
    ) as HTMLButtonElement;
    log.click();
    await settle(harness);
    expect(TestBed.inject(StudyStore).state().logs[0]).toMatchObject({
      s: 1,
      h: 5,
    });
    expect(text(root.querySelector('.toast'))).toContain('Logged 5 h on #1');
    expect(text(root)).toContain("Today's planned hours are done");
  });

  it('opens each view with a key, and every view draws', async () => {
    const harness = await open('/today');
    const titles: Record<string, RegExp> = {
      '2': /Week 1 of 37/,
      '3': /Learn/,
      '4': /The plan/,
      '5': /On track|At risk|Behind/,
      '6': /Job search/,
      '1': /Today/,
    };
    for (const [key, title] of Object.entries(titles)) {
      document.dispatchEvent(new KeyboardEvent('keydown', { key }));
      await settle(harness);
      const h2 = (harness.fixture.nativeElement as HTMLElement).querySelector(
        'h2',
      );
      expect(text(h2)).toMatch(title);
    }
  });

  it('folds a card, says where it stands, and remembers it', async () => {
    const harness = await open('/today');
    const root = harness.fixture.nativeElement as HTMLElement;
    const fold = root.querySelector('st-fold-card .fold') as HTMLButtonElement;
    expect(fold.getAttribute('aria-expanded')).toBe('true');
    fold.click();
    await settle(harness);
    expect(fold.getAttribute('aria-expanded')).toBe('false');
    expect(text(fold)).toContain('0 of 5 h done today');
    expect(localStorage.getItem('studytrack.fold')).toContain(
      'today:todays-plan',
    );
  });

  it('reviews a due card: say, see the answer, grade, and the next is scheduled', async () => {
    const harness = await open('/review');
    const root = harness.fixture.nativeElement as HTMLElement;
    expect(text(root)).toContain('No cards yet');

    const store = TestBed.inject(StudyStore);
    const actions = TestBed.inject(StudyActions);
    actions.addCard(
      1,
      'What makes a class a sequence?',
      '__len__ and __getitem__',
    );
    // Due tomorrow: move the day on.
    store.today.set(START + 2);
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
    expect(grades.map((b) => text(b).trim())).toEqual([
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
      due: '2026-12-12',
    });
    expect(text(root)).toContain('Done for today: 1 card reviewed.');
    expect(text(root.querySelector('.tabs'))).not.toContain('due');
  });

  it('opens the recall step on Log, and logs with what was recalled', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-08T09:00:00'));
    const harness = await open('/today');
    const root = harness.fixture.nativeElement as HTMLElement;
    const session = TestBed.inject(StudySession);
    const fluent = allMaterials(TestBed.inject(StudyStore).state()).find(
      (m) => m.id === 'fluent',
    );
    if (!fluent) throw new Error('no Fluent Python');
    session.start(fluent, 'read');
    vi.setSystemTime(new Date('2026-12-08T09:20:00'));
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
    expect(TestBed.inject(StudyStore).state().logs.at(-1)?.r).toBe(
      'The data model: dunder methods',
    );
    expect(session.current()).toBeNull();
    vi.useRealTimers();
  });

  it('recalculates the dates from today, keeps the work done, and goes back', async () => {
    const harness = await open('/progress');
    const root = harness.fixture.nativeElement as HTMLElement;
    const store = TestBed.inject(StudyStore);
    const button = (name: RegExp) =>
      Array.from(root.querySelectorAll('button')).find((b) =>
        name.test(text(b)),
      ) as HTMLButtonElement;
    // Week 3, with 2 h logged: far behind.
    TestBed.inject(StudyActions).logSession({
      skill: 1,
      hours: 2,
      day: '2026-12-10',
      note: '',
      finishes: false,
    });
    store.today.set(START + 16);
    await settle(harness);
    expect(text(root.querySelector('.status'))).toContain('Behind');
    // 1 h a week: too slow for a date, and not "no hours logged".
    expect(text(root.querySelector('.status'))).toContain(
      'at your 14-day pace: over ten years away · target 22 Aug 2027',
    );
    const logs = store.state().logs;

    button(/^ ?Recalculate my dates/).click();
    await settle(harness);
    const dialog = root.querySelector('st-recalculate-dialog dialog');
    expect(text(dialog)).toContain('2 of 900 plan hours done');
    expect(text(dialog)).toContain('At your last 14 days, 1 h a week');
    expect(text(dialog)).toContain('At your planned 25 h a week');
    // Four gates, each from its old date to a new one.
    const gates = Array.from(dialog?.querySelectorAll('.gates li') ?? []);
    expect(gates).toHaveLength(4);
    expect(text(gates[0])).toMatch(/Gate 1.*from 31 Jan.*to 28 Feb/);
    // Nothing is saved by looking.
    expect(store.state().re).toBeNull();

    // The real pace has no end within ten years, so it can't be used.
    button(/^ ?Last 14 days/).click();
    await settle(harness);
    expect(text(dialog)).toContain('takes over ten years');
    expect(button(/Use these dates/).disabled).toBe(true);

    button(/^ ?To keep 22 Aug/).click();
    await settle(harness);
    button(/Use these dates/).click();
    await settle(harness);
    expect(store.state().set.wh).toBeGreaterThan(25);
    expect(store.state().logs).toEqual(logs);
    expect(store.model().targets.end).toBeLessThanOrEqual(TARGET_END);
    const status = text(root.querySelector('.status'));
    expect(status).toContain('On track');
    expect(status).toContain('recalculated 23 Dec');
    expect(text(root.querySelector('h2'))).toContain('On track');
    expect(text(root)).toContain('You recalculated these dates on 23 Dec');
    expect(text(root.querySelector('.toast'))).toContain(
      'New dates from today: Gate 4 is on',
    );

    button(/^ ?Recalculate my dates/).click();
    await settle(harness);
    button(/Back to the plan's own dates/).click();
    await settle(harness);
    expect(store.state().re).toBeNull();
    expect(text(root.querySelector('.status'))).toContain('target 22 Aug 2027');
    // Undo brings the new dates back.
    store.undo();
    expect(store.model().targets.moved).toBe(true);
  });

  it('offers no new dates once every skill is done', async () => {
    const harness = await open('/today');
    const root = harness.fixture.nativeElement as HTMLElement;
    expect(text(root.querySelector('.status'))).toContain('Recalculate');
    TestBed.inject(StudyStore).commit((s) => {
      for (const skill of SKILLS) s.done[skill.n] = '2026-12-08';
    });
    await settle(harness);
    expect(text(root.querySelector('.status'))).not.toContain('Recalculate');
  });

  it('shows device sync as off, with a way to turn it on', async () => {
    const harness = await open('/plan');
    const root = harness.fixture.nativeElement as HTMLElement;
    expect(text(root.querySelector('.sync'))).toContain('Saved on this device');
    expect(text(root.querySelector('st-sync-panel'))).toContain(
      'Turn on device sync',
    );
  });
});
