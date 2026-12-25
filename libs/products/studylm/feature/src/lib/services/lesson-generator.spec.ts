import {
  type Block,
  type GenerateRequest,
  type GenerateResponse,
  type Lesson,
  type LessonOutline,
  loadBuiltInLessons,
  SPEC_VERSION,
  validateLesson,
  validateOutline,
} from '@ah/products/studylm/lessons';
import {
  assembleLesson,
  BUSY_RETRIES_MS,
  formatId,
  LessonGenerationError,
  LessonGenerator,
  lessonIdFor,
  withPractice,
} from './lesson-generator';

let golden: Lesson;
beforeAll(async () => {
  golden = (await loadBuiltInLessons()).find(
    (l) => l.id === 'binary-search',
  ) as Lesson;
});

/** The plan the golden lesson would have come from. */
function outlineOf(lesson: Lesson): LessonOutline {
  return {
    title: lesson.title,
    minutes: lesson.minutes,
    objectives: lesson.objectives,
    sections: lesson.sections.map((s) => ({
      id: s.id,
      title: s.title,
      intent: s.intent,
      blocks: s.blocks.map((b) => ({
        id: b.id,
        kind: b.kind,
        brief: `The ${b.kind} block ${b.id}.`,
      })),
    })),
    cards: lesson.cards,
  };
}

const ok = (data: unknown): GenerateResponse => ({
  success: true,
  code: 'OK',
  provider: 'test model',
  specVersion: SPEC_VERSION,
  data,
  message: null,
});

/** A workflow that answers from the golden lesson, with overrides by block. */
function fakeWorkflow(
  overrides: Record<string, (task: string) => unknown> = {},
) {
  const calls: GenerateRequest[] = [];
  const blocks = new Map(
    golden.sections.flatMap((s) => s.blocks.map((b) => [b.id, b])),
  );
  const ask = async (request: GenerateRequest) => {
    calls.push(request);
    const input = request.input as Record<string, unknown>;
    if (request.task === 'lesson-outline') return ok(outlineOf(golden));
    const id =
      request.task === 'lesson-block'
        ? (input['blockId'] as string)
        : (input['block'] as { id: string }).id;
    const override = overrides[id];
    return ok(override ? override(request.task) : blocks.get(id));
  };
  return { ask, calls };
}

const topic = {
  subject: 'Algorithms',
  sectionTitle: 'Binary search',
  sectionSummary: 'Finding a value in a sorted array by halving.',
  subtopics: ['lo, hi and mid'],
  tier: 'beginner' as const,
};

async function generate(
  generator: LessonGenerator,
  signal = new AbortController().signal,
) {
  const plan = await generator.outline(topic, signal);
  const draft = await generator.write(
    plan,
    topic.tier,
    signal,
    () => undefined,
  );
  return draft;
}

describe('LessonGenerator', () => {
  it('writes every block and assembles a lesson that passes every check', async () => {
    const { ask } = fakeWorkflow();
    const draft = await generate(new LessonGenerator(ask));
    expect(Object.values(draft.blocks).every((b) => b.state === 'ready')).toBe(
      true,
    );
    const lesson = assembleLesson('gen-1', 's-binary-search', draft);
    expect(validateLesson(lesson)).toMatchObject({ ok: true });
    expect(lesson.sections.flatMap((s) => s.blocks.map((b) => b.id))).toEqual(
      golden.sections.flatMap((s) => s.blocks.map((b) => b.id)),
    );
  });

  it('hands every block what the plan read in the official pages', async () => {
    const { ask, calls } = fakeWorkflow();
    const page = 'https://example.com/docs';
    const facts = ['The midpoint is lo + (hi - lo) / 2.', 'x'.repeat(500), ' '];
    const reading = async (request: GenerateRequest) => ({
      ...(await ask(request)),
      ...(request.task === 'lesson-outline' && { facts, readPages: [page] }),
    });
    const draft = await generate(new LessonGenerator(reading));
    const sent = calls
      .filter((c) => c.task === 'lesson-block')
      .map((c) => (c.input as { facts?: string[] }).facts);
    expect(sent.length).toBeGreaterThan(1);
    for (const given of sent) {
      expect(given).toEqual([facts[0], `${'x'.repeat(359)}…`]);
    }
    expect(draft.readPages).toEqual([page]);
  });

  it('names no page when the blocks were given nothing from it', async () => {
    const { ask, calls } = fakeWorkflow();
    // Version 2 of the workflow before it returned facts.
    const draft = await generate(
      new LessonGenerator(async (request) => ({
        ...(await ask(request)),
        readPages: ['https://example.com/docs'],
      })),
    );
    expect(draft.readPages).toEqual([]);
    expect(calls.some((c) => 'facts' in c.input)).toBe(false);
  });

  it('repairs a block that fails its checks, once', async () => {
    const good = golden.sections
      .flatMap((s) => s.blocks)
      .find((b) => b.id === 'predict-steps');
    const { ask, calls } = fakeWorkflow({
      // An answer index beyond the options: the checks reject it.
      'predict-steps': (task) =>
        task === 'lesson-block' ? { ...good, answer: 9 } : good,
    });
    const draft = await generate(new LessonGenerator(ask));
    expect(draft.blocks['predict-steps']).toMatchObject({
      state: 'ready',
      repaired: true,
    });
    const repair = calls.find((c) => c.task === 'block-repair');
    expect(
      (repair?.input as { issues: { path: string }[] }).issues[0].path,
    ).toContain('/answer');
  });

  it('skips a block that still fails after its repair, and keeps the rest', async () => {
    const broken = { id: 'predict-steps', kind: 'predict', question: '?' };
    const { ask } = fakeWorkflow({ 'predict-steps': () => broken });
    const draft = await generate(new LessonGenerator(ask));
    expect(draft.blocks['predict-steps'].state).toBe('skipped');
    const lesson = assembleLesson('gen-1', 's-binary-search', draft);
    expect(
      lesson.sections
        .flatMap((s) => s.blocks)
        .some((b) => b.id === 'predict-steps'),
    ).toBe(false);
    expect(validateLesson(lesson)).toMatchObject({ ok: true });
  });

  it('keeps a question whose explanation is still too long after its repair', async () => {
    const quiz = golden.sections
      .flatMap((s) => s.blocks)
      .find((b) => b.kind === 'quiz') as { id: string; explanation: string };
    const explanation = 'It halves what is left. '.repeat(22).trim();
    const { ask } = fakeWorkflow({
      [quiz.id]: () => ({ ...quiz, explanation }),
    });
    const draft = await generate(new LessonGenerator(ask));
    const status = draft.blocks[quiz.id];
    expect(status).toMatchObject({ state: 'ready', repaired: true });
    if (status.state !== 'ready') return;
    const kept = (status.block as { explanation: string }).explanation;
    expect(kept.length).toBeLessThanOrEqual(400);
    expect(kept.endsWith('is left.')).toBe(true);
  });

  it('shortens a long brief in a plan instead of refusing the lesson', async () => {
    const { ask, calls } = fakeWorkflow();
    const plan = outlineOf(golden);
    // One sentence of 271 characters, as a real model wrote it.
    const brief = `Show ${'a snippet and '.repeat(19)}`.trim();
    const { outline } = await new LessonGenerator(async (request) => {
      const reply = await ask(request);
      const [first, ...rest] = plan.sections;
      const [block, ...others] = first.blocks;
      return {
        ...reply,
        data: {
          ...plan,
          sections: [
            { ...first, blocks: [{ ...block, brief }, ...others] },
            ...rest,
          ],
        },
      };
    }).outline(topic, new AbortController().signal);
    const kept = outline.sections[0].blocks[0].brief;
    expect(brief.length).toBeGreaterThan(240);
    expect(kept.length).toBeLessThanOrEqual(240);
    expect(brief.startsWith(`${kept} `)).toBe(true);
    expect(calls).toHaveLength(1);
  });

  it('asks once more for a plan that fails the checks, then says why', async () => {
    const signal = new AbortController().signal;
    const { ask } = fakeWorkflow();
    let asked = 0;
    const second = new LessonGenerator(async (request) =>
      ++asked === 1 ? ok({ title: 'No sections' }) : ask(request),
    );
    expect((await second.outline(topic, signal)).outline.title).toBe(
      golden.title,
    );
    expect(asked).toBe(2);

    asked = 0;
    const never = new LessonGenerator(async () => {
      asked++;
      return ok({ title: 'No sections' });
    });
    await expect(never.outline(topic, signal)).rejects.toThrow(
      "plan didn't pass the checks",
    );
    expect(asked).toBe(2);
  });

  it('runs a trace before showing it, and has one that fails rewritten', async () => {
    const trace = golden.sections
      .flatMap((s) => s.blocks)
      .find((b) => b.kind === 'code-trace') as Block;
    const runs = {
      ...trace,
      language: 'javascript',
      mode: 'execute',
      code: 'let n = 1;\nn = n + 1;',
      call: null,
      frames: [],
    };
    // What a real model wrote: it fits the format, and can't run in the app.
    const imports = {
      ...runs,
      code: "import { signal } from '@angular/core';\nconst count = signal(0);",
    };
    const { ask, calls } = fakeWorkflow({
      [trace.id]: (task) => (task === 'lesson-block' ? imports : runs),
    });
    const draft = await generate(new LessonGenerator(ask));
    expect(draft.blocks[trace.id]).toMatchObject({
      state: 'ready',
      repaired: true,
      block: { code: runs.code },
    });
    const repair = calls.find(
      (c) =>
        c.task === 'block-repair' &&
        (c.input as { kind: string }).kind === 'code-trace',
    )?.input as { issues: { path: string; message: string }[] };
    expect(repair.issues).toHaveLength(1);
    expect(repair.issues[0].path).toBe('/code');
    expect(repair.issues[0].message).toContain('no imports');
    // The whole advice arrives: nothing cut off its end.
    expect(repair.issues[0].message.endsWith('code itself.')).toBe(true);

    const stubborn = fakeWorkflow({ [trace.id]: () => imports });
    const without = await generate(new LessonGenerator(stubborn.ask));
    expect(without.blocks[trace.id].state).toBe('skipped');
  });

  it('has every question proofread against the facts, and keeps the correction', async () => {
    const quiz = golden.sections
      .flatMap((s) => s.blocks)
      .find((b) => b.kind === 'quiz') as Block & { correct: number[] };
    const wrongKey = [quiz.correct[0] === 0 ? 1 : 0];
    const { ask, calls } = fakeWorkflow({
      [quiz.id]: (task) =>
        task === 'lesson-block' ? { ...quiz, correct: wrongKey } : quiz,
    });
    const facts = ['The midpoint is lo + (hi - lo) / 2.'];
    const draft = await generate(
      new LessonGenerator(async (request) => ({
        ...(await ask(request)),
        ...(request.task === 'lesson-outline' && { facts }),
      })),
    );
    expect(draft.blocks[quiz.id]).toMatchObject({
      state: 'ready',
      repaired: false,
      block: { correct: quiz.correct },
    });
    const looks = calls.filter((c) => c.task === 'block-repair');
    const asked = golden.sections
      .flatMap((s) => s.blocks)

      .filter(
        (b) =>
          ['quiz', 'predict', 'cloze', 'parsons', 'code-walkthrough'].includes(
            b.kind,
          ) ||
          (b.kind === 'predict-output' && b.mode === 'given'),
      );
    // One look each, and none at the rest.
    expect(
      looks.map((c) => (c.input as { block: Block }).block.id).sort(),
    ).toEqual(asked.map((b) => b.id).sort());
    for (const { input } of looks) expect(input).toMatchObject({ facts });
  });

  it('shows a real import path, even when proofreading left the wrong one', async () => {
    const quiz = golden.sections
      .flatMap((s) => s.blocks)
      .find((b) => b.kind === 'quiz') as Block;
    const importing = (path: string) => ({
      ...quiz,
      code: {
        language: 'typescript',
        code: `import { signal } from '${path}';`,
      },
    });
    const { ask, calls } = fakeWorkflow({
      [quiz.id]: () => importing('@angular/core/rxjs-signals'),
    });
    const draft = await generate(new LessonGenerator(ask));
    expect(draft.blocks[quiz.id]).toEqual({
      state: 'ready',
      repaired: false,
      block: importing('@angular/core'),
    });
    expect(
      calls.some(
        ({ task, input }) =>
          task === 'block-repair' &&
          (input as { block: Block }).block.id === quiz.id,
      ),
    ).toBe(true);
  });

  it('keeps a question as written when its proofreading fails', async () => {
    const { ask } = fakeWorkflow();
    const busy = {
      ...ok(null),
      success: false,
      code: 'AI_FAILOVER_EXHAUSTED' as const,
    };
    for (const answer of [
      async () => busy,
      async () => ok({ kind: 'quiz' }),
      // It was told not to number the options, and small models get them wrong.
      async ({ input }: GenerateRequest) => {
        const { block } = input as { block: Record<string, unknown> };
        return ok(
          'explanation' in block
            ? { ...block, explanation: 'Option 4 is true.' }
            : block,
        );
      },
      async () => {
        throw new Error('offline');
      },
    ]) {
      const waits: number[] = [];
      const draft = await generate(
        new LessonGenerator(
          (request) =>
            request.task === 'block-repair' ? answer(request) : ask(request),
          async (ms) => void waits.push(ms),
        ),
      );
      for (const block of golden.sections.flatMap((s) => s.blocks)) {
        expect(draft.blocks[block.id]).toMatchObject({
          state: 'ready',
          block,
        });
      }
      // A second look isn't worth making the learner wait for.
      expect(waits).toEqual([]);
    }
  });

  it('adds questions on the objectives to a plan with too little practice', () => {
    const plan = outlineOf(golden);
    expect(withPractice(plan)).toBe(plan);
    const reading = {
      ...plan,
      sections: [
        {
          id: 'check-yourself',
          title: 'Reading',
          intent: 'explain' as const,
          blocks: [{ id: 'p', kind: 'prose' as const, brief: 'Read.' }],
        },
      ],
    };
    const { sections } = withPractice(reading);
    expect(sections[0]).toBe(reading.sections[0]);
    expect(sections[1]).toMatchObject({
      id: 'check-yourself-2',
      intent: 'recap',
    });
    expect(sections[1].blocks.map((b) => b.kind)).toEqual(
      plan.objectives.slice(0, 3).map(() => 'quiz'),
    );
    expect(sections[1].blocks[0].brief).toContain(plan.objectives[0]);
    expect(validateOutline({ ...reading, sections })).toMatchObject({
      ok: true,
    });
  });

  it('tells the learner to re-import the workflow when the versions differ', async () => {
    const generator = new LessonGenerator(async () => ({
      ...ok(null),
      success: false,
      code: 'SPEC_MISMATCH',
      specVersion: SPEC_VERSION + 1,
    }));
    await expect(
      generator.outline(topic, new AbortController().signal),
    ).rejects.toThrow(LessonGenerationError);
    await expect(
      generator.outline(topic, new AbortController().signal),
    ).rejects.toThrow(/Re-import/);
  });

  it('writes blocks side by side in two lanes', async () => {
    const { ask, calls } = fakeWorkflow();
    await generate(new LessonGenerator(ask));
    const lanes = new Set(
      calls.filter((c) => c.task === 'lesson-block').map((c) => c.lane),
    );
    expect(lanes).toEqual(new Set([0, 1]));
  });

  it('waits out a busy minute before giving up', async () => {
    const { ask } = fakeWorkflow();
    const busy = {
      ...ok(null),
      success: false,
      code: 'AI_FAILOVER_EXHAUSTED' as const,
      message: 'All four AI models failed.',
    };
    let outlineCalls = 0;
    const pauses: number[] = [];
    const generator = new LessonGenerator(
      async (request, signal) => {
        if (request.task === 'lesson-outline' && outlineCalls++ < 2) {
          return busy;
        }
        return ask(request, signal);
      },
      async (ms) => {
        pauses.push(ms);
      },
    );
    await expect(
      generator.outline(topic, new AbortController().signal),
    ).resolves.toMatchObject({ provider: 'test model' });
    // Per-minute quotas can take the whole minute to clear.
    expect(pauses).toEqual([...BUSY_RETRIES_MS]);
    expect(Math.max(...pauses)).toBeGreaterThanOrEqual(60_000);

    const always = new LessonGenerator(
      async () => busy,
      async () => undefined,
    );
    // `passes` tells a bulk run to wait instead of moving on.
    await expect(
      always.outline(topic, new AbortController().signal),
    ).rejects.toMatchObject({
      message: 'All four AI models failed.',
      passes: true,
    });
  });

  it('asks to wait for the pages only when there are some to wait for', async () => {
    const { ask, calls } = fakeWorkflow();
    const generator = new LessonGenerator(ask);
    const signal = new AbortController().signal;
    const pages = ['https://example.com/docs'];
    await generator.outline(topic, signal);
    await generator.outline({ ...topic, pages }, signal);
    await generator.outline({ ...topic, pages, fromMemory: true }, signal);
    expect(calls.map((call) => call.waitForPages)).toEqual([
      undefined,
      true,
      undefined,
    ]);
  });

  it('stops when cancelled', async () => {
    const controller = new AbortController();
    const { ask } = fakeWorkflow();
    const generator = new LessonGenerator(async (request, signal) => {
      if (request.task === 'lesson-block') controller.abort();
      return ask(request, signal);
    });
    await expect(generate(generator, controller.signal)).rejects.toThrow();
  });
});

describe('ids', () => {
  it('derives a stable lesson id and a section id in the format', () => {
    expect(lessonIdFor('subj-1', 'Sec 1.2')).toBe(
      lessonIdFor('subj-1', 'Sec 1.2'),
    );
    expect(lessonIdFor('subj-1', 'Sec 1.2')).toMatch(/^gen-[0-9a-f]{8}$/);
    expect(formatId('Sec 1.2: Event Loop!')).toBe('s-sec-1-2-event-loop');
  });
});
