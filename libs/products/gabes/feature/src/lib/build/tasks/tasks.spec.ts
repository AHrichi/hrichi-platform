import { computed, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { DemoParkRemote } from '@ah/products/gabes/data-access';
import {
  blankTask,
  type BuildEvent,
  type BuildEventData,
  type BuildEventKind,
  buildEvent,
  canRecord,
  type CourseElement,
  dayAfter,
  foldBuild,
  type PalmState,
  parkDay,
  stockLevels,
  taskViews,
  type WorkTask,
} from '@ah/products/gabes/domain';
import { procedureById } from '@ah/products/gabes/domain/howto';
import { PreferencesStore } from '@ah/shared/state';
import { PARK_REMOTE } from '../../park/park-remote.token';
import { BuildStore } from '../build-store';
import { GuideRunner } from '../guides-hub/guide-runner';
import { TASKS_COPY } from './tasks-i18n';
import { TasksScreen } from './tasks-screen';
import { TasksToday } from './tasks-today';

function must<T>(v: T | null | undefined): T {
  if (v === null || v === undefined) throw new Error('missing');
  return v;
}

async function until(
  harness: RouterTestingHarness,
  done?: () => boolean,
  rounds = 40,
) {
  const page = harness.fixture.nativeElement as HTMLElement;
  let last = '';
  let same = 0;
  for (let i = 0; i < rounds; i++) {
    await new Promise((resolve) => setTimeout(resolve, 0));
    await harness.fixture.whenStable();
    harness.fixture.detectChanges();
    if (done) {
      if (done()) return;
      continue;
    }
    const now = page.innerHTML;
    same = now === last ? same + 1 : 0;
    last = now;
    if (same >= 3) return;
  }
}

const AT = new Date(Date.now() - 60_000).toISOString();

/** The build log in memory, with the real fold, and the crew's limits. */
function fakeStore(
  manage: boolean,
  seed: readonly WorkTask[] = [],
  before: readonly BuildEvent[] = [],
) {
  const events = signal<BuildEvent[]>([
    ...before,
    ...seed.map((t, i) => buildEvent(`seed-${i}`, 'task.saved', AT, null, t)),
  ]);
  const state = computed(() => foldBuild(events()));
  return {
    demo: true,
    events,
    state,
    elements: computed(() => [...state().elements.values()]),
    taskViews: computed(() =>
      taskViews(state().tasks, state().taskProgress, parkDay(new Date())),
    ),
    levels: computed(() => stockLevels(state().movements)),
    palmStates: signal(new Map<string, PalmState>()),
    closed: signal(new Map<string, readonly ('fault' | 'upkeep')[]>()),
    canManage: signal(manage),
    refused: signal<BuildEventKind | null>(null),
    async record<K extends BuildEventKind>(kind: K, data: BuildEventData[K]) {
      if (!canRecord(kind, manage)) return;
      events.update((all) => [
        ...all,
        buildEvent(
          crypto.randomUUID(),
          kind,
          new Date().toISOString(),
          'demo-staff-1',
          data,
        ),
      ]);
    },
  };
}

const TODAY = parkDay(new Date());
const task = (id: string, extra: Partial<WorkTask> = {}): WorkTask => ({
  ...blankTask(id, TODAY),
  title: `Task ${id}`,
  ...extra,
});

async function open(
  url: string,
  options: {
    manage?: boolean;
    seed?: readonly WorkTask[];
    before?: readonly BuildEvent[];
  } = {},
) {
  const store = fakeStore(options.manage ?? true, options.seed, options.before);
  TestBed.configureTestingModule({
    providers: [
      provideRouter([
        { path: 'today/tasks', component: TasksScreen },
        { path: 'today', component: TasksToday },
        { path: 'guides/do/:id', component: GuideRunner },
      ]),
      { provide: PARK_REMOTE, useValue: new DemoParkRemote() },
      { provide: BuildStore, useValue: store },
    ],
  });
  TestBed.inject(PreferencesStore).setLanguage('en');
  const harness = await RouterTestingHarness.create(url);
  const root = harness.fixture.nativeElement as HTMLElement;
  await until(harness, () => !!root.querySelector('h1, h2'));
  await until(harness);
  return { harness, root, store, router: TestBed.inject(Router) };
}

const button = (root: ParentNode, text: string) =>
  must(
    [...root.querySelectorAll<HTMLButtonElement>('button')].find(
      (b) => b.textContent?.trim() === text,
    ),
  );
const cards = (root: HTMLElement) =>
  [...root.querySelectorAll<HTMLElement>('li.task')].map((li) => ({
    title: li.querySelector('h3')?.textContent?.trim(),
    status: li.getAttribute('data-status'),
  }));
const dialog = () => must(document.querySelector<HTMLElement>('dialog[open]'));

function fill(id: string, value: string) {
  const box = must(
    document.querySelector<HTMLInputElement | HTMLSelectElement>(`#${id}`),
  );
  box.value = value;
  box.dispatchEvent(
    new Event(box instanceof HTMLSelectElement ? 'change' : 'input'),
  );
}

afterEach(() => {
  TestBed.resetTestingModule();
  localStorage.clear();
});

describe('Tasks (ADR-0054)', () => {
  it('lets the owner plan a task with its guide and time', async () => {
    const { harness, root, store } = await open('/today/tasks');
    expect(root.querySelector('h1')?.textContent).toContain('Tasks');
    // The owner plans for everyone, so sees everyone's tasks first.
    expect(root.textContent).toContain('No tasks on this day.');
    button(root, 'New task').click();
    await until(harness, () => !!document.querySelector('#task-title'));
    // Nothing typed: the form says why and keeps it.
    button(dialog(), 'Save the task').click();
    await until(harness);
    expect(dialog().textContent).toContain('Say what to do');
    fill('task-title', 'Tension Z-01');
    fill('task-start', '08:30');
    fill('task-minutes', '90');
    fill('task-guide', 'guide-ladder');
    await until(harness);
    button(dialog(), 'Save the task').click();
    await until(harness, () => cards(root).length === 1);
    expect(cards(root)).toEqual([{ title: 'Tension Z-01', status: 'planned' }]);
    const card = must(root.querySelector('li.task'));
    expect(card.textContent).toContain('08:30–10:00');
    expect(card.textContent).toContain(
      must(procedureById('guide-ladder')).title.en,
    );
    expect(card.textContent).toContain('Whoever is free');
    expect(root.querySelector('.count')?.textContent).toContain(': 1');
    expect(store.events().map((e) => e.kind)).toEqual(['task.saved']);
  });

  it('lets the crew take a task forward, and say what stops them', async () => {
    const { harness, root, store } = await open('/today/tasks', {
      manage: false,
      seed: [task('a'), task('b', { people: ['someone-else'] })],
    });
    expect(root.textContent).not.toContain('New task');
    expect(cards(root).map((c) => c.title)).toEqual(['Task a']);
    // "Everyone" shows the other person's task too.
    const all = must(
      [...root.querySelectorAll<HTMLElement>('[role="radio"], button')].find(
        (b) => b.textContent?.trim() === 'Everyone',
      ),
    );
    all.click();
    await until(harness, () => cards(root).length === 2);

    const first = () => must(root.querySelector<HTMLElement>('li.task'));
    button(first(), 'Start').click();
    await until(harness, () => cards(root)[0]?.status === 'started');
    button(first(), 'I’m stuck').click();
    await until(harness, () => !!document.querySelector('#stuck-note'));
    const note = must(
      document.querySelector<HTMLTextAreaElement>('#stuck-note'),
    );
    note.value = 'No 13 mm spanner';
    note.dispatchEvent(new Event('input'));
    button(dialog(), 'Tell the owner').click();
    await until(harness, () => cards(root)[0]?.status === 'stuck');
    expect(first().textContent).toContain('Stuck: No 13 mm spanner');
    button(first(), 'Mark done').click();
    await until(harness, () => cards(root)[0]?.status === 'done');
    expect(
      store.events().filter((e) => e.kind === 'task.progress'),
    ).toHaveLength(3);
  });

  it('keeps a task waiting until what comes first is done', async () => {
    const { harness, root } = await open('/today/tasks', {
      seed: [
        task('dig', { title: 'Dig the hole', start: '07:00' }),
        task('pour', {
          title: 'Pour the footing',
          start: '09:00',
          after: ['dig'],
        }),
      ],
    });
    const pour = () => must(root.querySelectorAll<HTMLElement>('li.task')[1]);
    expect(pour().getAttribute('data-status')).toBe('waiting');
    expect(pour().textContent).toContain('First: Dig the hole');
    expect(pour().textContent).not.toContain('Start');
    button(must(root.querySelector('li.task')), 'Mark done').click();
    await until(
      harness,
      () => pour().getAttribute('data-status') === 'planned',
    );
    expect(pour().textContent).not.toContain('First:');
  });

  it('starts a task with its guide, and marks it done at the guide’s end', async () => {
    const { harness, root, router } = await open('/today/tasks', {
      seed: [task('a', { title: 'Climb to Z-01', guideId: 'guide-ladder' })],
    });
    button(root, 'Start with the guide').click();
    await until(harness, () => router.url.startsWith('/guides/do/'));
    expect(router.url).toBe('/guides/do/guide-ladder?task=a');
    await until(harness, () => !!root.querySelector('.for-task'));
    expect(root.querySelector('.for-task')?.textContent).toContain(
      'For the task: Climb to Z-01',
    );
  });

  it('opens the day in the address', async () => {
    const day = '2030-05-04';
    const { root } = await open(`/today/tasks?day=${day}`, {
      seed: [task('later', { day, title: 'Later' })],
    });
    expect(cards(root).map((c) => c.title)).toEqual(['Later']);
    expect(
      root.querySelector<HTMLInputElement>('input[type="date"]')?.value,
    ).toBe(day);
  });

  it('has the same words in every language', () => {
    const shape = (o: unknown): unknown =>
      typeof o === 'object' && o !== null
        ? Object.fromEntries(
            Object.entries(o)
              .sort(([a], [b]) => a.localeCompare(b))
              .map(([k, v]) => [k, shape(v)]),
          )
        : typeof o;
    expect(shape(TASKS_COPY.fr)).toEqual(shape(TASKS_COPY.en));
    expect(shape(TASKS_COPY.ar)).toEqual(shape(TASKS_COPY.en));
  });
});

/** Tomorrow: a task there is never late, whatever the hour of the test. */
const NEXT = dayAfter(TODAY, 1);
const lines = (root: ParentNode) =>
  [...root.querySelectorAll('ga-task-conflicts li')].map((li) => ({
    level: li.getAttribute('data-level'),
    text: (li.querySelector('.text')?.textContent ?? '')
      .replace(/[\u2068\u2069]/g, '')
      .replace(/\s+/g, ' ')
      .trim(),
  }));

describe('conflicts in the plan (ADR-0057)', () => {
  const staff = async () => new DemoParkRemote().staffList();
  const two = async () => {
    const who = must((await staff())[1]);
    return {
      who,
      seed: [
        task('a', {
          title: 'Grease Z-02',
          day: NEXT,
          start: '09:00',
          minutes: 60,
          people: [who.id],
        }),
        task('b', {
          title: 'Tension Z-01',
          day: NEXT,
          start: '09:30',
          minutes: 60,
          people: [who.id],
        }),
      ],
    };
  };

  it('says who is on two tasks at once, on both cards, and counts it once', async () => {
    const { who, seed } = await two();
    const { harness, root } = await open(`/today/tasks?day=${NEXT}`, { seed });
    await until(harness, () => lines(root)[0]?.text.includes(who.fullName));
    expect(lines(root).map((l) => l.level)).toEqual(['clash', 'clash']);
    expect(lines(root)[0]?.text).toContain('Same person twice');
    expect(lines(root)[0]?.text).toContain(
      `${who.fullName}: also on “Tension Z-01”, 09:30–10:30`,
    );
    expect(root.querySelector('.count')?.textContent).toContain('Clashes: 1');
  });

  it('lets the owner call it fine, and undo that', async () => {
    const { seed } = await two();
    const { harness, root, store } = await open(`/today/tasks?day=${NEXT}`, {
      seed,
    });
    button(root, 'That’s fine').click();
    await until(harness, () => lines(root).length === 0);
    expect(root.querySelector('.said')?.textContent).toContain(
      'Marked as fine: Same person twice',
    );
    expect(root.querySelector('.count')?.textContent).not.toContain('Clashes');
    button(root, 'Undo').click();
    await until(harness, () => lines(root).length === 2);
    expect(store.events()).toHaveLength(4);
  });

  it('shows the crew their clash, without the owner’s button', async () => {
    const { seed } = await two();
    const { root } = await open(`/today/tasks?day=${NEXT}&who=all`, {
      seed,
      manage: false,
    });
    expect(lines(root)).toHaveLength(2);
    expect(root.textContent).not.toContain('That’s fine');
  });

  it('names the other days with a clash, a tap away', async () => {
    const { seed } = await two();
    const { harness, root, router } = await open('/today/tasks', { seed });
    expect(root.querySelector('.count')?.textContent).not.toContain('Clashes');
    const link = must(root.querySelector<HTMLAnchorElement>('.elsewhere a'));
    expect(link.textContent).toContain('(1)');
    link.click();
    await until(harness, () => cards(root).length === 2);
    expect(router.url).toBe(`/today/tasks?day=${NEXT}`);
  });

  it('says it while the task is typed, with who is busy and a free hour', async () => {
    const { who, seed } = await two();
    const { harness, root, store } = await open(`/today/tasks?day=${NEXT}`, {
      seed: [must(seed[0])],
    });
    button(root, 'New task').click();
    await until(harness, () => !!document.querySelector('#task-title'));
    const panel = () => must(dialog().querySelector<HTMLElement>('.checks'));
    expect(panel().textContent).toContain('No clash with the other tasks.');
    fill('task-title', 'Tension Z-01');
    fill('task-start', '09:30');
    fill('task-minutes', '60');
    await until(harness, () => (dialog().textContent ?? '').includes('Busy:'));
    const tick = must(
      [...dialog().querySelectorAll('ah-check-item')].find((i) =>
        i.textContent?.includes(who.fullName),
      ),
    );
    expect(tick.textContent).toContain('Grease Z-02');
    must(tick.querySelector('input')).click();
    await until(harness, () => lines(panel()).length === 1);
    expect(panel().textContent).toContain('To look at: 1');
    // In a form, no way to another page: it would lose what was typed.
    expect(panel().querySelector('a')).toBeNull();
    button(panel(), 'Start at 10:00 instead').click();
    await until(harness, () => lines(panel()).length === 0);
    button(dialog(), 'Save the task').click();
    await until(harness, () => cards(root).length === 2);
    expect(store.events().at(-1)?.data).toMatchObject({
      start: '10:00',
      people: [who.id],
      agreed: [],
    });
  });

  it('checks an agreed clash again from either task', async () => {
    const { seed } = await two();
    const { harness, root } = await open(`/today/tasks?day=${NEXT}`, { seed });
    button(root, 'That’s fine').click();
    await until(harness, () => lines(root).length === 0);
    // Said on the first; taken back from the second.
    button(must(root.querySelectorAll('li.task')[1]), 'Change').click();
    await until(harness, () => !!document.querySelector('#task-title'));
    expect(lines(dialog())[0]?.text).toContain('The owner is fine with this');
    button(dialog(), 'Check it again').click();
    await until(harness, () => lines(dialog())[0]?.level === 'clash');
    button(dialog(), 'Save the task').click();
    await until(harness, () => lines(root).length === 2);
  });

  it('asks for the permit before the guide starts, and there too', async () => {
    const { harness, root, router } = await open('/today/tasks', {
      seed: [task('w', { title: 'Weld', guideId: 'guide-stick-welding' })],
    });
    const permit = () =>
      lines(root).find((l) => l.text.includes('Open a permit first'));
    expect(permit()?.level).toBe('first');
    expect(permit()?.text).toContain('Hot work');
    const way = must(
      root.querySelector<HTMLAnchorElement>('a[href*="tab=permits"]'),
    );
    expect(way.getAttribute('href')).toBe('/guides/safety?tab=permits');
    button(root, 'Start with the guide').click();
    await until(harness, () => router.url.startsWith('/guides/do/'));
    await until(harness, () => !!permit());
    expect(permit()?.text).toContain('Hot work');
  });

  it('plans the tools, and says when the park hasn’t enough', async () => {
    const wrench = must(
      [...foldBuild([]).items.values()].find((i) => i.category === 'tool'),
    );
    const { harness, root, store } = await open(`/today/tasks?day=${NEXT}`, {
      before: [
        buildEvent('m', 'movement.recorded', AT, null, {
          id: 'm',
          itemId: wrench.id,
          kind: 'counted',
          quantity: 1,
          storeId: 's',
          toStoreId: null,
          elementId: null,
          batchId: null,
          at: AT,
          note: '',
          photoIds: [],
        }),
      ],
      seed: [
        task('a', {
          title: 'Clips on Z-02',
          day: NEXT,
          start: '09:00',
          minutes: 60,
          needs: [{ itemId: wrench.id, quantity: 1 }],
        }),
      ],
    });
    button(root, 'New task').click();
    await until(harness, () => !!document.querySelector('#task-title'));
    fill('task-title', 'Clips on Z-01');
    fill('task-start', '09:30');
    button(dialog(), 'Add a tool or material').click();
    await until(harness, () => !!document.querySelector('#task-need-0'));
    // A line with no item is refused, by name.
    button(dialog(), 'Save the task').click();
    await until(harness);
    expect(dialog().textContent).toContain('Choose each item');
    fill('task-need-0', wrench.id);
    await until(harness, () => lines(dialog()).length === 1);
    expect(dialog().textContent).toContain('The park has 1.');
    expect(lines(dialog())[0]?.text).toContain('Not enough tools');
    expect(lines(dialog())[0]?.text).toContain('2 needed at once');
    button(dialog(), 'Save the task').click();
    await until(harness, () => cards(root).length === 2);
    expect(store.events().at(-1)?.data).toMatchObject({
      needs: [{ itemId: wrench.id, quantity: 1 }],
    });
  });

  it('counts the plan’s clashes on Today for the owner only', async () => {
    const { seed } = await two();
    const { root } = await open('/today', { seed });
    const way = must(
      [...root.querySelectorAll('a')].find((a) =>
        a.textContent?.includes('Clashes in the plan: 1'),
      ),
    );
    expect(way.getAttribute('href')).toBe(`/today/tasks?day=${NEXT}`);
    TestBed.resetTestingModule();
    const crew = await open('/today', { seed, manage: false });
    expect(crew.root.textContent).not.toContain('Clashes in the plan');
  });

  it('names what is wrong on a task of today’s', async () => {
    const elements: CourseElement[] = [
      { id: 'z1', code: 'Z-01', name: '', palmIds: [] } as never,
    ];
    const { root } = await open('/today', {
      before: elements.map((e) =>
        buildEvent('e', 'element.saved', AT, null, e),
      ),
      seed: [
        task('a', { start: '09:00', minutes: 60, elementId: 'z1' }),
        task('b', { start: '09:00', minutes: 60, elementId: 'z1' }),
      ],
    });
    expect(root.querySelector('li')?.textContent).toContain('Same place twice');
  });
});
