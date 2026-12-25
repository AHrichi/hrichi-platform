import AxeBuilder from '@axe-core/playwright';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { workspaceRoot } from '@nx/devkit';
import type { Locator, Page } from '@playwright/test';
import { development, expect, test } from './support/test';

// The shell's service worker would fetch for the page, out of page.route's
// sight, so requests could reach a real n8n. Block it for these tests.
test.use({ serviceWorkers: 'block' });

/**
 * n8n is down for every test here: each request to it is answered with an
 * error before it leaves the browser, so no real n8n is ever called.
 */
async function n8nDown(page: Page): Promise<string[]> {
  const calls: string[] = [];
  const answer = async (route: Parameters<Parameters<Page['route']>[1]>[0]) => {
    calls.push(route.request().postData() ?? '');
    await route.fulfill({ status: 503, body: 'n8n is down' });
  };
  await page.route('http://127.0.0.1:5678/**', answer);
  if (development.n8nUrl) await page.route(`${development.n8nUrl}/**`, answer);
  return calls;
}

/** The lesson's main button: Start, Next step, Continue, Skip for now. */
const mainButton = (page: Page) =>
  page.locator('sl-lesson-view .bar button').last();

/** Goes through a lesson, one press at a time, until `target` is on screen. */
async function goOnTo(page: Page, target: Locator): Promise<void> {
  await expect(mainButton(page)).toBeVisible({ timeout: 20_000 });
  for (let i = 0; i < 90 && !(await target.isVisible()); i++) {
    await mainButton(page).click();
    // Let the next screen draw, or its question would be pressed past.
    await page.evaluate(
      () =>
        new Promise((drawn) =>
          requestAnimationFrame(() => requestAnimationFrame(drawn)),
        ),
    );
  }
  await expect(target).toBeVisible();
}

let n8nCalls: string[] = [];

test.beforeEach(async ({ page }) => {
  n8nCalls = await n8nDown(page);
});

test.afterEach(async () => {
  // Every StudyLM page pings n8n as it starts; the stub must have answered.
  // A short test can be over a moment before the ping.
  await expect.poll(() => n8nCalls.length).toBeGreaterThan(0);
});

test('each screen has its own address and title', async ({ page }) => {
  await page.goto('/apps/studylm');
  await expect(page).toHaveURL(/\/apps\/studylm\/roadmap$/);
  await expect(page).toHaveTitle('Roadmap · StudyLM');
  // The pill never claims a connection it hasn't made.
  await expect(
    page.getByRole('button', { name: /n8n Engine: Offline/ }),
  ).toBeVisible({ timeout: 15_000 });

  await page.getByRole('link', { name: 'Lessons', exact: true }).click();
  await expect(page).toHaveURL(/\/apps\/studylm\/learn$/);
  await expect(page).toHaveTitle('Lessons · StudyLM');
  await expect(page.getByRole('heading', { level: 3 })).toHaveCount(7);
});

test('an AI failure says so, instead of serving made-up content', async ({
  page,
}) => {
  await page.goto('/apps/studylm/roadmap');
  await page.getByRole('button', { name: 'Generate Roadmap' }).first().click();
  await expect(page.getByText('The AI couldn’t make a roadmap')).toBeVisible();
  await expect(page.getByText('No Curriculum Roadmap Yet')).toBeVisible();
});

test('plays binary search by keyboard and remembers the answers', async ({
  page,
}) => {
  await page.goto('/apps/studylm/learn/binary-search');
  await expect(page).toHaveTitle(
    'Binary search: halving your way to the answer · StudyLM',
  );

  // One screen at a time: what it's for, the idea, then a prediction.
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await expect(page.getByText('I am thinking of a number')).toBeVisible();
  await page.getByRole('button', { name: 'Continue' }).click();
  const predict = page.locator('sl-predict');
  await predict.getByRole('radio', { name: '3', exact: true }).check();
  await predict.getByRole('button', { name: 'Lock in my prediction' }).click();
  await expect(predict.getByRole('status')).toContainText('Right');

  // Then step through the search with the arrow keys.
  await page.getByRole('button', { name: 'Continue' }).click();
  const visual = page.getByRole('group', { name: 'Searching for 9, stepped' });
  await visual.focus();
  await page.keyboard.press('ArrowRight');
  await expect(visual).toContainText('Step 1 of');
  await page.keyboard.press('End');
  await expect(visual).toContainText('found it');

  const axe = await new AxeBuilder({ page })
    .include('ah-studylm-lesson-screen')
    .analyze();
  expect(axe.violations).toEqual([]);

  // A reload opens the lesson on the screen it was left on.
  await page.reload();
  await expect(
    page.getByRole('group', { name: 'Searching for 9, stepped' }),
  ).toContainText('found it');
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(page.locator('sl-predict').getByRole('status')).toContainText(
    'Right',
  );
});

test('a missed question gets another try, then comes back at the end', async ({
  page,
}) => {
  await page.goto('/apps/studylm/learn/binary-search');
  const predict = page.locator('sl-predict');
  await goOnTo(page, predict);
  await predict.getByRole('radio', { name: '7', exact: true }).check();
  await predict.getByRole('button', { name: 'Lock in my prediction' }).click();
  await expect(predict).toContainText('Not quite');
  // The answer waits until it's asked for.
  await expect(predict.locator('.option-correct')).toHaveCount(0);
  await predict.getByRole('button', { name: 'Show me the answer' }).click();
  await expect(predict.locator('.option-correct')).toHaveText(/3/);

  // It comes back after the lesson, unanswered.
  await goOnTo(page, page.getByText('Another go'));
  await expect(predict.locator('sl-check-feedback')).toHaveCount(0);
  await predict.getByRole('radio', { name: '3', exact: true }).check();
  await predict.getByRole('button', { name: 'Lock in my prediction' }).click();
  await expect(predict.getByRole('status')).toContainText('Right');

  // Then the lesson's cards, from memory, and what to do next.
  await goOnTo(page, page.getByText('Say it from memory'));
  await page.getByRole('button', { name: 'Show the answer' }).click();
  await page.getByRole('button', { name: 'I knew it' }).click();
  await goOnTo(page, page.getByRole('heading', { name: 'Lesson finished' }));
  await expect(
    page.getByText('You have 1 of 4 questions right.'),
  ).toBeVisible();
  await page.getByRole('link', { name: /^Next lesson:/ }).click();
  await expect(page).toHaveURL(/\/learn\/http-request$/);
  await expect(
    page.getByRole('button', { name: 'Start', exact: true }),
  ).toBeVisible();
});

test('a prediction’s reveal opens the visual at the step that answers it', async ({
  page,
}) => {
  await page.goto('/apps/studylm/learn/http-request');
  const predict = page.locator('sl-predict');
  await goOnTo(page, predict);
  await predict.getByRole('radio', { name: 'Only the CDN' }).check();
  await predict.getByRole('button', { name: 'Lock in my prediction' }).click();
  await expect(predict.getByRole('status')).toContainText('Not quite');
  await predict.getByRole('button', { name: 'See it in the visual' }).click();
  await expect(page.locator('#block-cache-flow')).toContainText(/Step \d+ of/);
});

test('StudyLM keeps the portfolio’s data in its demo database', async ({
  page,
}) => {
  await page.goto('/apps/studylm/learn');
  await expect(page.getByRole('heading', { level: 3 }).first()).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(async () =>
        (await indexedDB.databases()).map((db) => db.name),
      ),
    )
    .toContain('ah-demo-studylm');
});

/** The built-in binary-search lesson, which the stubbed AI "writes" again. */
const GOLDEN = JSON.parse(
  readFileSync(
    join(
      workspaceRoot,
      'libs/products/studylm/lessons/src/golden/binary-search.lesson.json',
    ),
    'utf8',
  ),
) as {
  title: string;
  minutes: number;
  objectives: string[];
  cards: unknown[];
  sections: {
    id: string;
    title: string;
    intent: string;
    blocks: { id: string; kind: string }[];
  }[];
};

/**
 * n8n as a working workflow, answered in the test: a one-section roadmap,
 * then each lesson stage from the golden lesson. The first try at the
 * prediction breaks the format's checks, so the repair path runs.
 */
const DOC = 'https://example.com/binary-search';
const FACT = 'The midpoint is lo + (hi - lo) / 2.';

async function n8nWorking(
  page: Page,
  calls: string[],
  /** What the workflow says it can do; none is an older workflow. */
  features: readonly string[] = [],
): Promise<void> {
  const blocks = new Map(
    GOLDEN.sections.flatMap((s) => s.blocks.map((b) => [b.id, b])),
  );
  const reply = (data: unknown) => ({
    success: true,
    code: 'OK',
    provider: 'stub',
    specVersion: 1,
    data,
    message: null,
  });
  const answer = async (route: Parameters<Parameters<Page['route']>[1]>[0]) => {
    const body = route.request().postData() ?? '{}';
    calls.push(body);
    const request = JSON.parse(body) as {
      action: string;
      task?: string;
      input?: {
        blockId?: string;
        block?: { id: string };
        pages?: string[];
      };
    };
    let json: unknown = {
      ok: true,
      success: true,
      providers: ['stub'],
      features,
    };
    if (request.action === 'generate_roadmap') {
      json = {
        success: true,
        canonicalSubject: 'Algorithms',
        domain: 'data-structures-algos',
        branches: [
          {
            id: 'b1',
            title: 'Searching',
            sections: [
              {
                id: 'sec-1-1',
                code: '1.1',
                title: 'Binary search',
                summary: 'Finding a value in a sorted array by halving it.',
                difficultyTier: 'beginner',
                subtopics: ['lo, hi and mid'],
                officialDocs: [{ title: 'Binary search guide', url: DOC }],
              },
            ],
          },
        ],
      };
    } else if (request.task === 'lesson-outline') {
      // The plan reads the pages it is given, for the blocks to use.
      const read = request.input?.pages ?? [];
      const outline = reply({
        title: GOLDEN.title,
        minutes: GOLDEN.minutes,
        objectives: GOLDEN.objectives,
        cards: GOLDEN.cards,
        sections: GOLDEN.sections.map((s) => ({
          id: s.id,
          title: s.title,
          intent: s.intent,
          blocks: s.blocks.map((b) => ({
            id: b.id,
            kind: b.kind,
            brief: `The ${b.kind} block.`,
          })),
        })),
      });
      json = { ...outline, readPages: read, facts: read.length ? [FACT] : [] };
    } else if (request.task === 'lesson-block') {
      const id = request.input?.blockId ?? '';
      const block = blocks.get(id);
      json = reply(id === 'predict-steps' ? { ...block, answer: 9 } : block);
    } else if (request.task === 'block-repair') {
      json = reply(blocks.get(request.input?.block?.id ?? ''));
    } else if (request.action === 'elaborate_concept') {
      json = {
        success: true,
        provider: 'stub',
        elaboration: {
          id: 'simpler',
          mode: 'deep_dive',
          conceptTitle: 'Guess the number',
          summary: 'It is like opening a dictionary in the middle.',
          bulletPoints: ['Each look throws away half the pages.'],
          provider: 'stub',
          timestamp: '2026-12-24T10:00:00.000Z',
        },
      };
    } else if (request.action === 'generate_section_practice') {
      json = {
        success: true,
        provider: 'stub',
        readPages: [DOC],
        flashcards: [
          [
            'What does binary search halve each step?',
            'The search interval.',
            DOC,
          ],
          ['What must be true of the array?', 'It is sorted.', ''],
        ].map(([front, back, sourceCitation]) => ({
          front,
          back,
          category: 'Searching',
          codeSnippet: '',
          codeLanguage: '',
          sourceCitation,
        })),
        quiz: [
          {
            question: 'Which precondition does binary search require?',
            options: [
              'A sorted array',
              'Unique values only',
              'Power-of-two length',
              'Linked list nodes',
            ],
            correctIndex: 0,
            explanation: 'Order lets one look discard half the range.',
            codeSnippet: '',
            codeLanguage: '',
            sourceCitation: DOC,
          },
        ],
      };
    } else if (request.action === 'generate_section_flashcards') {
      json = {
        success: true,
        provider: 'stub',
        sectionId: 'sec-1-1',
        docsGrounded: ['Algorithms'],
        flashcards: [
          {
            id: 'fc-sec-1-1-a',
            tier: 'beginner',
            front: 'What does binary search halve each step?',
            back: 'The remaining sorted search interval.',
            category: 'Searching',
          },
          {
            id: 'fc-sec-1-1-b',
            tier: 'beginner',
            front: 'What is binary search time complexity?',
            back: 'O(log n) comparisons on a sorted array.',
            category: 'Searching',
          },
        ],
      };
    } else if (request.action === 'generate_section_quiz') {
      json = {
        success: true,
        provider: 'stub',
        sectionId: 'sec-1-1',
        docsGrounded: ['Algorithms'],
        quiz: [
          {
            id: 'qz-sec-1-1-a',
            tier: 'beginner',
            question: 'Which precondition does binary search require?',
            options: [
              'A sorted array',
              'Unique values only',
              'Power-of-two length',
              'Linked list nodes',
            ],
            correctIndex: 0,
            explanation:
              'Ordering lets mid comparisons discard half the range.',
          },
        ],
      };
    }
    await route.fulfill({ json });
  };
  await page.route('http://127.0.0.1:5678/**', answer);
  if (development.n8nUrl) await page.route(`${development.n8nUrl}/**`, answer);
}

test('writes a lesson for a roadmap section, repairing a broken block', async ({
  page,
}) => {
  await n8nWorking(page, n8nCalls);
  await page.goto('/apps/studylm/roadmap');
  await page.getByRole('button', { name: 'Generate Roadmap' }).first().click();
  await page.getByText('Binary search', { exact: true }).first().click();
  await page.getByRole('button', { name: 'Write a Lesson' }).click();

  await expect(page).toHaveURL(/\/apps\/studylm\/learn\/gen-[0-9a-f]{8}$/);
  await expect(page.getByRole('heading', { level: 2 })).toHaveText(
    GOLDEN.title,
    {
      timeout: 20_000,
    },
  );
  // This workflow can't read pages, so the lesson says it is from memory.
  await expect(page.getByText(/from memory, not from the docs/)).toBeVisible();
  // The broken prediction was repaired, not skipped.
  await goOnTo(page, page.locator('sl-predict'));
  await expect(page.getByText(/left out/)).toHaveCount(0);
  // Its wrong answer went back once; questions also get a second look.
  const repairs = n8nCalls.filter(
    (c) => c.includes('"block-repair"') && c.includes('"answer":9'),
  );
  expect(repairs).toHaveLength(1);

  // It's saved: the roadmap offers to open it, and Lessons lists it.
  await page.getByRole('link', { name: 'All lessons' }).click();
  await expect(
    page.getByRole('heading', { level: 3, name: 'Algorithms' }),
  ).toBeVisible();

  // Roadmap section card keeps primary + study actions upfront and tucks overwrite actions into an overflow menu.
  await page
    .getByRole('navigation', { name: 'StudyLM screens' })
    .getByRole('link', { name: /^Roadmap/ })
    .click();
  const sectionCard = page.locator('#section-sec-1-1');
  await sectionCard.getByRole('button', { name: 'Approve Section' }).click();
  await sectionCard
    .getByRole('button', { name: 'Generate Flashcards' })
    .click();
  await expect(
    sectionCard.getByRole('button', { name: 'Study Cards (2)' }),
  ).toBeVisible();
  await sectionCard.getByRole('button', { name: 'Generate Quiz' }).click();
  await expect(
    sectionCard.getByRole('button', { name: 'Take Quiz (1)' }),
  ).toBeVisible();

  const primaryActions = sectionCard.locator('.section-actions-primary button');
  await expect(primaryActions).toHaveCount(3);
  await expect(
    sectionCard.getByRole('button', { name: 'Open Lesson' }),
  ).toBeVisible();
  await expect(
    sectionCard.getByRole('button', { name: 'Rewrite Lesson' }),
  ).toHaveCount(0);
  await expect(
    sectionCard.getByRole('button', { name: 'Regenerate Flashcards' }),
  ).toHaveCount(0);

  const moreBtn = sectionCard.getByRole('button', {
    name: 'More section actions',
  });
  await moreBtn.click();
  const menu = page.getByRole('menu', { name: 'More section actions' });
  await expect(menu).toBeVisible();
  await expect(
    menu.getByRole('menuitem', { name: 'Rewrite Lesson' }),
  ).toBeVisible();
  await expect(
    menu.getByRole('menuitem', { name: 'Regenerate Flashcards' }),
  ).toBeVisible();
  await expect(
    menu.getByRole('menuitem', { name: 'Regenerate Quiz' }),
  ).toBeVisible();

  const axeOpen = await new AxeBuilder({ page })
    .include('studylm-roadmap-explorer')
    .analyze();
  expect(axeOpen.violations).toEqual([]);

  await page.keyboard.press('Escape');
  await expect(menu).toHaveCount(0);
  await expect(moreBtn).toBeFocused();

  await moreBtn.click();
  await menu.getByRole('menuitem', { name: 'Regenerate Flashcards' }).click();
  await expect(menu).toHaveCount(0);
  expect(
    n8nCalls.filter((c) => c.includes('generate_section_flashcards')).length,
  ).toBeGreaterThanOrEqual(2);
});

test('one press writes the whole roadmap, and today says what to study', async ({
  page,
}) => {
  await n8nWorking(page, n8nCalls, ['section-practice', 'pages']);
  const axe = async (part: string) => {
    const { violations } = await new AxeBuilder({ page })
      .include(part)
      .analyze();
    expect(violations).toEqual([]);
  };
  await page.goto('/apps/studylm/roadmap');
  await page.getByRole('button', { name: 'Generate Roadmap' }).first().click();

  // Lessons, cards and quizzes, each with how many are missing.
  const bulk = page.locator('studylm-bulk-panel');
  for (const kind of ['Lessons (1)', 'Flashcards (1)', 'Quizzes (1)']) {
    await expect(bulk.getByRole('button', { name: kind })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  }
  await axe('studylm-bulk-panel');
  await bulk.getByRole('button', { name: 'Write what is missing' }).click();
  await expect(bulk.getByRole('status')).toContainText('All written.', {
    timeout: 20_000,
  });
  await axe('studylm-bulk-panel');
  // One request for cards and quiz, and the lesson plan gets the real pages.
  const sent = n8nCalls.filter((c) => c.includes('generate_section_'));
  expect(sent).toHaveLength(1);
  expect(sent[0]).toContain(DOC);
  expect(n8nCalls.find((c) => c.includes('lesson-outline'))).toContain(DOC);
  // What the plan read there reaches every screen's writer.
  const written = n8nCalls.filter((c) => c.includes('"lesson-block"'));
  expect(written.length).toBeGreaterThan(1);
  for (const call of written) expect(call).toContain(FACT);

  // The lesson comes first; then the new cards.
  const today = page.locator('studylm-today-panel');
  await expect(today.getByRole('button')).toHaveText([
    /Next lesson: Binary search/,
    /Learn new cards \(2\)/,
  ]);
  await axe('studylm-today-panel');
  await today.getByRole('button', { name: /Learn new cards/ }).click();

  // Think first: no rating until the answer is showing, by key or button.
  const deck = page.locator('ah-flashcard-deck');
  const good = deck.getByRole('button', { name: /Good/ });
  await expect(deck.getByText('Recalled: 0 of 2')).toBeVisible();
  await expect(good).toHaveCount(0);
  await page.keyboard.press('3');
  await expect(deck.getByText('Recalled: 0 of 2')).toBeVisible();
  await deck.getByRole('button', { name: 'Show the answer' }).click();
  await expect(deck.getByText('Written from:')).toBeVisible();
  await axe('ah-flashcard-deck');
  // Forgotten: it comes back before the review is over.
  await deck.getByRole('button', { name: /Again/ }).click();
  for (const recalled of [1, 2]) {
    await deck.getByRole('button', { name: 'Show the answer' }).click();
    // The second card names no page the AI opened, so it says so.
    await expect(deck.getByText(/from memory, not from the docs/)).toHaveCount(
      recalled === 1 ? 1 : 0,
    );
    if (recalled === 1) await axe('ah-flashcard-deck');
    await good.click();
    if (recalled < 2) {
      await expect(deck.getByText('Recalled: 1 of 2')).toBeVisible();
    }
  }
  await expect(
    deck.getByRole('heading', { name: 'Review done' }),
  ).toBeVisible();
  await expect(deck.getByText('Needed another go: 1.')).toBeVisible();
  await expect(deck.getByText(/Next review:/)).toBeVisible();
  await axe('ah-flashcard-deck');

  // The quiz ends with a result, and a way back to what was missed.
  await deck.getByRole('button', { name: 'Take a quiz' }).click();
  const quiz = page.locator('ah-quiz-arena');
  await quiz.getByRole('button', { name: /Linked list nodes/ }).click();
  await quiz.getByRole('button', { name: /Submit/ }).click();
  const result = quiz.locator('studylm-quiz-result');
  await expect(result).toContainText('0 of 1 right');
  await expect(result).toContainText('A sorted array');
  await axe('ah-quiz-arena');
  await result.getByRole('button', { name: 'Retry my mistakes (1)' }).click();
  await quiz.getByRole('button', { name: /A sorted array/ }).click();
  await quiz.getByRole('button', { name: /Submit/ }).click();
  await expect(result).toContainText('1 of 1 right');

  // It is all still there after a reload.
  await page.goto('/apps/studylm/roadmap');
  await expect(today.getByRole('button')).toHaveCount(1);
  await expect(bulk.locator('section')).toHaveCount(0);

  // A new roadmap asks first, and its sections keep what was written.
  const roadmaps = () =>
    n8nCalls.filter((c) => c.includes('generate_roadmap')).length;
  const before = roadmaps();
  page.once('dialog', (dialog) => void dialog.dismiss());
  await page.getByRole('button', { name: 'Resynthesize Roadmap' }).click();
  expect(roadmaps()).toBe(before);
  page.once('dialog', (dialog) => void dialog.accept());
  await page.getByRole('button', { name: 'Resynthesize Roadmap' }).click();
  await expect.poll(roadmaps).toBe(before + 1);
  await expect(
    page.getByRole('button', { name: 'Resynthesize Roadmap' }),
  ).toBeEnabled();
  await expect(bulk.locator('section')).toHaveCount(0);

  // The lesson says which page it was written from.
  await today.getByRole('button', { name: /Next lesson/ }).click();
  const lesson = page.locator('ah-studylm-lesson-screen');
  await expect(lesson.getByText('Written from:')).toBeVisible();
  await expect(
    lesson.getByRole('link', { name: 'Binary search guide' }),
  ).toHaveAttribute('href', DOC);
  await axe('ah-studylm-lesson-screen');
});

/** A working workflow whose model that opens the official pages is busy. */
async function pagesBusy(page: Page) {
  await page.clock.install();
  await n8nWorking(page, n8nCalls, ['section-practice', 'pages']);
  let busy = true;
  const refuse = async (route: Parameters<Parameters<Page['route']>[1]>[0]) => {
    const body = route.request().postData() ?? '';
    if (!busy || !body.includes('"waitForPages":true')) return route.fallback();
    n8nCalls.push(body);
    await route.fulfill({
      json: {
        success: false,
        code: 'PAGES_BUSY',
        data: null,
        message: 'Busy.',
      },
    });
  };
  await page.route('http://127.0.0.1:5678/**', refuse);
  if (development.n8nUrl) await page.route(`${development.n8nUrl}/**`, refuse);
  const asked = (what: string) =>
    n8nCalls.filter((c) => c.includes(what)).length;
  return {
    asked,
    open: () => (busy = false),
    /** Lets each wait pass; `notice` shows while one goes on. */
    sitOut: async (what: string, waits: number[], notice: Locator) => {
      const before = asked(what);
      for (const [i, seconds] of waits.entries()) {
        await expect(notice).toBeVisible();
        await page.clock.fastForward(seconds * 1000);
        await expect.poll(() => asked(what)).toBe(before + i + 1);
      }
    },
    axe: async (part: string) => {
      const { violations } = await new AxeBuilder({ page })
        .include(part)
        .analyze();
      expect(violations).toEqual([]);
    },
  };
}
const TRYING_AGAIN = /Trying them again at \d\d:\d\d/;

test('a lesson waits for the official pages, and is not written from memory unasked', async ({
  page,
}) => {
  const { asked, axe, open, sitOut } = await pagesBusy(page);
  await page.goto('/apps/studylm/roadmap');
  await page.getByRole('button', { name: 'Generate Roadmap' }).first().click();
  await page.getByText('Binary search', { exact: true }).first().click();
  await page.getByRole('button', { name: 'Write a Lesson' }).click();

  const lesson = page.locator('ah-studylm-lesson-screen');
  const waiting = lesson.getByText(TRYING_AGAIN);
  await expect(waiting).toBeVisible();
  await expect(lesson.getByRole('button', { name: 'Cancel' })).toBeVisible();
  await axe('ah-studylm-lesson-screen');
  await sitOut('lesson-outline', [30, 60, 120], waiting);
  await expect(lesson.getByRole('alert')).toContainText('still can’t be read');
  await expect(
    lesson.getByRole('button', { name: 'Write it from memory' }),
  ).toBeVisible();
  await axe('ah-studylm-lesson-screen');
  expect(asked('"lesson-block"')).toBe(0);

  // Another go, and this time they open during the first wait.
  await lesson.getByRole('button', { name: 'Try the pages again' }).click();
  await expect(waiting).toBeVisible();
  open();
  await page.clock.fastForward(30_000);
  await expect(lesson.getByText('Written from:')).toBeVisible({
    timeout: 20_000,
  });
});

test('cards and a bulk run wait for the official pages too, then offer memory', async ({
  page,
}) => {
  const { axe, sitOut } = await pagesBusy(page);
  await page.goto('/apps/studylm/roadmap');
  await page.getByRole('button', { name: 'Generate Roadmap' }).first().click();
  await page.getByText('Binary search', { exact: true }).first().click();

  const section = page.locator('#section-sec-1-1');
  await section.getByRole('button', { name: 'Generate Flashcards' }).click();
  const waiting = section.getByRole('status').filter({ hasText: TRYING_AGAIN });
  await expect(waiting).toContainText('Flashcards:');
  await axe('#section-sec-1-1');
  await sitOut('"questions":0', [30, 60, 120], waiting);
  await expect(section.getByRole('alert')).toContainText('still can’t be read');
  await axe('#section-sec-1-1');
  await section
    .getByRole('button', { name: 'Flashcards: Write it from memory' })
    .click();
  await expect(
    section.getByRole('button', { name: 'Study Cards (2)' }),
  ).toBeVisible();
  await expect(section.getByRole('alert')).toHaveCount(0);

  // A bulk run waits for all it has left, then makes the same offer.
  const bulk = page.locator('studylm-bulk-panel');
  await bulk.getByRole('button', { name: 'Write what is missing' }).click();
  await sitOut(
    'lesson-outline',
    [20, 45, 60, 120],
    bulk.getByText(/Going on at/),
  );
  await expect(bulk.getByRole('status')).toContainText(
    'The official pages can’t be read right now',
  );
  await axe('studylm-bulk-panel');
  await bulk
    .getByRole('button', { name: 'Write the rest from memory' })
    .click();
  await expect(bulk.getByRole('status')).toContainText('All written.', {
    timeout: 20_000,
  });
});

test('a screen the learner doesn’t get is explained more simply', async ({
  page,
}) => {
  await n8nWorking(page, n8nCalls);
  await page.goto('/apps/studylm/learn/binary-search');
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await page.getByRole('button', { name: /Explain it more simply/ }).click();

  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('like opening a dictionary');
  // The AI is given the words on this screen, not a guess at the topic.
  const asked = n8nCalls.find((c) => c.includes('elaborate_concept')) ?? '';
  expect(asked).toContain('I am thinking of a number');
  const axe = await new AxeBuilder({ page })
    .include('ah-elaboration-modal')
    .analyze();
  expect(axe.violations).toEqual([]);

  // Closing it leaves the learner where they were.
  await dialog.getByRole('button', { name: 'Got it, thanks!' }).click();
  await expect(page.getByText('I am thinking of a number')).toBeVisible();
});

test('every built-in lesson plays every visual to its end', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  for (const lesson of [
    'binary-search',
    'http-request',
    'event-loop',
    'recursion',
    'bfs',
    'lookups',
    'git-branching',
  ]) {
    await page.goto(`/apps/studylm/learn/${lesson}`);
    await page.getByRole('button', { name: 'Start', exact: true }).click();
    await page.getByRole('button', { name: 'Contents' }).click();
    await page
      .getByRole('button', { name: 'Whole lesson on one page' })
      .click();
    const visuals = page.locator('sl-stepped-visual');
    await expect(visuals.first()).toBeVisible();
    for (let i = 0; i < (await visuals.count()); i++) {
      await visuals.nth(i).focus();
      await page.keyboard.press('End');
    }
    await expect(
      page.locator('sl-chart-view, sl-stepped-visual').first(),
    ).toBeVisible();
  }
  expect(errors).toEqual([]);
});

test.describe('on a phone', () => {
  test.use({
    viewport: { width: 375, height: 812 },
    hasTouch: true,
    isMobile: true,
  });

  // Every press must land: a question wider than the phone once pushed the
  // button off the screen, and the learner was stuck.
  for (const lesson of [
    'binary-search',
    'http-request',
    'event-loop',
    'recursion',
    'bfs',
    'lookups',
    'git-branching',
  ]) {
    test(`${lesson} can be finished with the main button alone`, async ({
      page,
    }) => {
      await page.goto(`/apps/studylm/learn/${lesson}`);
      await goOnTo(
        page,
        page.getByRole('heading', { name: 'Lesson finished' }),
      );
      const { page: wide, screen } = await page.evaluate(() => ({
        page: document.documentElement.scrollWidth,
        screen: document.documentElement.clientWidth,
      }));
      expect(wide).toBeLessThanOrEqual(screen);
    });
  }
});

const apiOrigin = development.apiUrl ?? 'http://localhost:3000';

test('standalone StudyLM pairs a device and pulls remote lessons without n8n', async ({
  page,
}) => {
  await page.goto('/apps/studylm/roadmap');
  await expect(
    page.getByRole('button', { name: /n8n Engine: Offline/ }),
  ).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole('button', { name: /^Sync:/ })).toHaveCount(0);

  await page.route('http://localhost:4307/site-config.json', (route) =>
    route.fulfill({ json: development }),
  );
  await page.route(`${apiOrigin}/studylm/pairing`, (route) =>
    route.fulfill({
      status: 201,
      json: {
        pairingId: '11111111-1111-4111-8111-111111111111',
        expiresAt: '2026-11-13T23:59:59.000Z',
      },
    }),
  );
  await page.route(`${apiOrigin}/studylm/pairing/*/confirm`, (route) =>
    route.fulfill({
      json: {
        deviceId: '22222222-2222-4222-8222-222222222222',
        deviceName: 'Phone Browser',
        token: 'v1.22222222-2222-4222-8222-222222222222.2000000000.sig',
        expiresAt: '2027-05-01T00:00:00.000Z',
      },
    }),
  );
  await page.route(`${apiOrigin}/studylm/devices`, (route) =>
    route.fulfill({
      json: [
        {
          id: '22222222-2222-4222-8222-222222222222',
          name: 'Phone Browser',
          pairedAt: '2026-11-13T12:00:00.000Z',
          lastSeenAt: '2026-11-13T12:00:00.000Z',
          current: true,
        },
      ],
    }),
  );
  await page.route(`${apiOrigin}/studylm/sync`, (route) =>
    route.fulfill({
      json: {
        cursor: 2,
        more: false,
        rejected: [],
        pull: [
          {
            kind: 'subject',
            id: 'subj-synced-1',
            seq: 1,
            by: '11111111-1111-4111-8111-111111111111',
            updatedAt: '2026-11-13T12:00:00.000Z',
            data: {
              id: 'subj-synced-1',
              title: 'Distributed Consensus',
              sources: [],
              overview: null,
              roadmap: {
                subject: 'Distributed Consensus',
                canonicalSubject: 'Distributed Consensus',
                domain: 'distributed-systems',
                branches: [
                  {
                    id: 'br-1',
                    title: 'Consensus',
                    sections: [
                      {
                        id: 'sec-raft-1',
                        code: '1.1',
                        title: 'Raft Leader Election',
                        summary: 'How Raft elects a single leader per term.',
                        difficultyTier: 'intermediate',
                        subtopics: ['Terms', 'Randomized timers'],
                      },
                    ],
                  },
                ],
              },
              flashcards: [],
              quizQuestions: [],
              createdAt: '2026-11-13T11:55:00.000Z',
              updatedAt: '2026-11-13T12:00:00.000Z',
              deletedAt: null,
            },
          },
          {
            kind: 'lesson',
            id: 'gen-synced-raft',
            seq: 2,
            by: '11111111-1111-4111-8111-111111111111',
            updatedAt: '2026-11-13T12:01:00.000Z',
            data: {
              id: 'gen-synced-raft',
              subjectId: 'subj-synced-1',
              sectionId: 'sec-raft-1',
              draft: {
                outline: { sections: [] },
                tier: 'intermediate',
                blocks: {},
              },
              lesson: {
                id: 'gen-synced-raft',
                title: 'Raft Leader Election',
                tier: 'intermediate',
                minutes: 10,
                objectives: ['Understand Raft terms'],
                sections: [
                  {
                    id: 's1',
                    title: 'Terms and leaders',
                    intent: 'hook',
                    blocks: [
                      {
                        kind: 'prose',
                        id: 'b1',
                        markdown:
                          'Raft divides time into monotonically increasing terms.',
                      },
                    ],
                  },
                ],
              },
              generatedAt: '2026-11-13T12:01:00.000Z',
              updatedAt: '2026-11-13T12:01:00.000Z',
              deletedAt: null,
            },
          },
        ],
      },
    }),
  );

  await page.goto('http://localhost:4307/roadmap');
  await page
    .getByRole('button', { name: /Sync: Local/ })
    .click({ timeout: 15_000 });
  await page.getByLabel('Device name').fill('Phone Browser');
  await page.getByRole('button', { name: 'Send code to Telegram' }).click();
  await page.getByLabel('6-digit code').fill('123456');
  await page.getByRole('button', { name: 'Confirm & pair device' }).click();

  await expect(page.getByRole('button', { name: /Sync: Synced/ })).toBeVisible({
    timeout: 10_000,
  });
  await page.getByRole('button', { name: 'Close', exact: true }).last().click();

  await page.getByRole('link', { name: 'Lessons', exact: true }).click();
  await expect(
    page.getByRole('heading', { level: 3, name: 'Distributed Consensus' }),
  ).toBeVisible({ timeout: 10_000 });
  await expect(page.getByText('Raft Leader Election')).toBeVisible();

  await page.goto('http://localhost:4307/learn/gen-synced-raft');
  await expect(
    page.getByRole('heading', { level: 2, name: 'Raft Leader Election' }),
  ).toBeVisible({ timeout: 10_000 });
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await expect(
    page.getByText('Raft divides time into monotonically increasing terms.'),
  ).toBeVisible();
});
