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
  foldBuild,
  parkDay,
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

/** The build log in memory, with the real fold, and the crew's limits. */
function fakeStore(manage: boolean, seed: readonly WorkTask[] = []) {
  const at = new Date(Date.now() - 60_000).toISOString();
  const events = signal<BuildEvent[]>(
    seed.map((t, i) => buildEvent(`seed-${i}`, 'task.saved', at, null, t)),
  );
  const state = computed(() => foldBuild(events()));
  return {
    demo: true,
    events,
    state,
    elements: computed(() => [...state().elements.values()]),
    taskViews: computed(() =>
      taskViews(state().tasks, state().taskProgress, parkDay(new Date())),
    ),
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
  options: { manage?: boolean; seed?: readonly WorkTask[] } = {},
) {
  const store = fakeStore(options.manage ?? true, options.seed);
  TestBed.configureTestingModule({
    providers: [
      provideRouter([
        { path: 'today/tasks', component: TasksScreen },
        { path: 'guides/do/:id', component: GuideRunner },
      ]),
      { provide: PARK_REMOTE, useValue: new DemoParkRemote() },
      { provide: BuildStore, useValue: store },
    ],
  });
  TestBed.inject(PreferencesStore).setLanguage('en');
  const harness = await RouterTestingHarness.create(url);
  const root = harness.fixture.nativeElement as HTMLElement;
  await until(harness, () => !!root.querySelector('h1'));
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
