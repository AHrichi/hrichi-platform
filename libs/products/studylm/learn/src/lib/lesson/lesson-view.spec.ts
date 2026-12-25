import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { Block, Lesson } from '@ah/products/studylm/lessons';
import {
  type ExplainRequest,
  type LessonProgressState,
  LessonView,
} from './lesson-view';

const quiz = (id: string): Block =>
  ({
    id,
    kind: 'quiz',
    question: `Question ${id}?`,
    code: null,
    options: ['Right one', 'Wrong one'],
    correct: [0],
    explanation: `Because of ${id}.`,
  }) as Block;

const LESSON: Lesson = {
  specVersion: 1,
  id: 'queues',
  sectionId: 's',
  title: 'Queues',
  tier: 'beginner',
  minutes: 8,
  objectives: ['Use a queue'],
  sections: [
    {
      id: 'first',
      title: 'Waiting in line',
      intent: 'hook',
      blocks: [
        {
          id: 'intro',
          kind: 'prose',
          markdown: 'First in, first out.',
        } as Block,
        {
          id: 'line',
          kind: 'stack-queue',
          title: 'A line',
          mode: 'queue',
          initial: [],
          steps: ['one', 'two'].map((id) => ({
            id,
            title: `Add ${id}`,
            narration: `${id} joins the end.`,
            focus: [],
            ops: [{ op: 'enqueue', id, label: id }],
            pauseFor: null,
          })),
        } as unknown as Block,
      ],
    },
    {
      id: 'second',
      title: 'Check it',
      intent: 'recap',
      blocks: [quiz('q1'), quiz('q2')],
    },
  ],
  cards: [
    { type: 'fact', front: 'What is FIFO?', back: 'First in, first out' },
  ],
};

@Component({
  imports: [LessonView],
  template: `<sl-lesson-view
    [lesson]="lesson()"
    [progress]="progress()"
    [writing]="writing()"
    [canExplain]="true"
    (progressChange)="saved.push($event)"
    (explain)="asked.push($event)"
    ><p lessonAfter>What next</p></sl-lesson-view
  >`,
})
class Host {
  readonly lesson = signal(LESSON);
  readonly progress = signal<LessonProgressState | null>(null);
  readonly writing = signal(false);
  readonly saved: LessonProgressState[] = [];
  readonly asked: ExplainRequest[] = [];
}

async function open(progress: LessonProgressState | null = null) {
  const fixture = TestBed.createComponent(Host);
  const host = fixture.componentInstance;
  host.progress.set(progress);
  await fixture.whenStable();
  const root: HTMLElement = fixture.nativeElement;
  const text = () => (root.textContent ?? '').replace(/\s+/g, ' ');
  const button = (name: string) =>
    [...root.querySelectorAll('button')].find(
      (b) =>
        !b.closest('[inert]') &&
        (b.textContent ?? '').replace(/\s+/g, ' ').trim().includes(name),
    );
  const press = async (name: string) => {
    const found = button(name);
    if (!found) throw new Error(`No “${name}” button in: ${text()}`);
    found.click();
    await fixture.whenStable();
  };
  const answer = async (option: number) => {
    root.querySelectorAll<HTMLInputElement>('sl-quiz input')[option].click();
    await fixture.whenStable();
    await press('Check');
  };
  return { fixture, host, root, text, button, press, answer };
}

describe('LessonView', () => {
  it('opens on what the lesson is for, with one thing to press', async () => {
    const { text, root, button } = await open();
    expect(text()).toContain('Use a queue');
    expect(button('Start')).toBeDefined();
    expect(root.querySelector('sl-lesson-block')).toBeNull();
  });

  it('goes through a visual’s steps with the same button, then on', async () => {
    const { text, press, button } = await open();
    await press('Start');
    expect(text()).toContain('First in, first out.');
    await press('Next step');
    expect(text()).toContain('one joins the end.');
    await press('Next step');
    expect(text()).toContain('two joins the end.');
    expect(button('Next step')).toBeUndefined();
    await press('Continue');
    expect(text()).toContain('Question q1?');
  });

  it('doesn’t give the answer away after a miss, until asked', async () => {
    const { text, answer, press, root } = await open({
      steps: {},
      checks: {},
      completedAt: null,
      place: 'q1',
    });
    await answer(1);
    expect(text()).toContain('Not quite');
    expect(text()).not.toContain('Because of q1');
    expect(root.querySelector('.option-correct')).toBeNull();
    // Trying again leads; going on is there, but quiet.
    expect(root.querySelector('.bar .primary')).toBeNull();
    expect(root.querySelector('.bar .ghost:last-child')?.textContent).toContain(
      'Continue',
    );
    await press('Show me the answer');
    expect(text()).toContain('Because of q1');
    expect(root.querySelector('.option-correct')?.textContent).toContain(
      'Right one',
    );
  });

  it('brings a missed and a skipped question back, then the cards', async () => {
    const { host, text, answer, press, root } = await open({
      steps: {},
      checks: {},
      completedAt: null,
      place: 'q1',
    });
    await answer(1);
    await press('Try again');
    await answer(0);
    // Right in the end, but it took two goes.
    expect(host.saved.at(-1)?.checks['q1']).toMatchObject({
      correct: true,
      missed: true,
    });
    await press('Continue');
    await press('Skip for now');

    expect(text()).toContain('Another go');
    expect(text()).toContain('Question q1?');
    // It comes back unanswered.
    expect(root.querySelector('sl-check-feedback')).toBeNull();
    await answer(0);
    expect(host.saved.at(-1)?.checks['q1'].missed).toBe(false);
    await press('Continue');
    expect(text()).toContain('Question q2?');
    await answer(0);
    await press('Continue');

    expect(text()).toContain('Say it from memory');
    await press('Show the answer');
    await press('I knew it');
    expect(host.saved.at(-1)?.completedAt).toBeNull();
    await press('Finish');
    expect(text()).toContain('You have 2 of 2 questions right.');
    expect(text()).toContain('What next');
    expect(host.saved.at(-1)?.completedAt).not.toBeNull();
  });

  it('counts only its own screens until there is something to redo', async () => {
    const { root, text, press } = await open();
    const at = () => root.querySelector('[role=status]')?.textContent?.trim();
    // Start, two for the first section, two questions, cards and finish.
    const total = Number(at()?.split(' of ')[1]);
    await press('Start');
    expect(at()).toBe(`Screen 2 of ${total}`);
    await press('Contents');
    await press('Wrap-up');
    // Jumping ahead still brings back the questions that were passed by.
    expect(text()).toContain('Another go');
    expect(at()).toBe(`Screen ${total - 1} of ${total + 2}`);
  });

  it('offers what is still shaky at the end, asked afresh', async () => {
    const { text, press, root } = await open({
      steps: {},
      checks: { q1: { answer: [1], correct: false } },
      completedAt: null,
      place: '@recall',
    });
    await press('Skip the cards');
    expect(text()).toContain('You have 0 of 2 questions right.');
    await press('Try it again');
    expect(text()).toContain('Question q1?');
    expect(root.querySelector('sl-check-feedback')).toBeNull();
  });

  it('reopens on the screen and step it was left on', async () => {
    const { text } = await open({
      steps: { line: 0 },
      checks: {},
      completedAt: null,
      place: 'intro',
    });
    expect(text()).toContain('Step 1 of 2');
  });

  it('keeps the learner’s place when progress is synced in', async () => {
    const { fixture, host, press, text } = await open();
    await press('Start');
    host.progress.set({
      steps: {},
      checks: {},
      completedAt: null,
      place: 'q2',
    });
    await fixture.whenStable();
    expect(text()).toContain('First in, first out.');
  });

  it('opens a lesson saved without cards or objectives, and ends after it', async () => {
    const { fixture, host, press, text } = await open();
    const bare: Partial<Lesson> = { ...LESSON };
    delete bare.cards;
    delete bare.objectives;
    host.lesson.set({ ...bare, id: 'early' } as Lesson);
    await fixture.whenStable();
    expect(text()).toContain('Queues');
    await press('Start');
    await press('Contents');
    await press('Check it');
    await press('Skip for now');
    await press('Skip for now');
    // Both come back, then straight to the end: there are no cards.
    await press('Skip for now');
    await press('Skip for now');
    expect(text()).toContain('Lesson finished');
    expect(text()).not.toContain('Say it from memory');
  });

  it('can’t be finished while more is being written', async () => {
    const { fixture, host, button, press } = await open({
      steps: {},
      checks: { q2: { answer: [0], correct: true } },
      completedAt: null,
      place: 'q2',
    });
    host.writing.set(true);
    await fixture.whenStable();
    expect(button('Writing the next part')?.disabled).toBe(true);
    host.writing.set(false);
    await fixture.whenStable();
    await press('Continue');
  });

  it('asks for a simpler explanation of the screen being read', async () => {
    const { host, press } = await open();
    await press('Start');
    await press('Explain it more simply');
    expect(host.asked).toEqual([
      {
        title: 'Waiting in line',
        text: 'First in, first out.\nA line one joins the end. two joins the end.',
      },
    ]);
  });

  it('starts a finished lesson again with every question unanswered', async () => {
    const { host, press } = await open({
      steps: { line: 1 },
      checks: { q1: { answer: [0], correct: true } },
      completedAt: '2026-12-24T10:00:00.000Z',
      place: '@finish',
    });
    await press('Go through it again');
    expect(host.saved.at(-1)).toMatchObject({
      checks: {},
      steps: {},
      place: 'intro',
    });
  });

  it('shows the whole lesson on one page when asked', async () => {
    const { press, root, text } = await open({
      steps: {},
      checks: {},
      completedAt: null,
      place: 'q1',
    });
    await press('Contents');
    await press('Whole lesson on one page');
    expect(root.querySelectorAll('sl-lesson-block')).toHaveLength(4);
    expect(text()).toContain('What next');
    await press('Contents');
    await press('One screen at a time');
    expect(root.querySelectorAll('sl-lesson-block')).toHaveLength(1);
  });
});
