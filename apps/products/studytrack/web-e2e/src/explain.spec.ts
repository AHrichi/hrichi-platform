import { join } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { type Browser, expect, type Page, test } from '@playwright/test';

// Explain (ADR-0053): an AI explains what is being read. Ollama and the
// assistant's Worker are stand-ins here; what matters is what each is sent.
const PDF = join(__dirname, 'fixtures', 'three-pages.pdf');
const OLLAMA = 'http://127.0.0.1:11434';
const CORS = { 'access-control-allow-origin': '*' };

interface Sent {
  readonly url: string;
  readonly body: string;
}

async function device(
  browser: Browser,
  options: { width?: number; ollama?: 'on' | 'off' | 'blocked' } = {},
) {
  const { width = 1280, ollama = 'on' } = options;
  const context = await browser.newContext({
    viewport: { width, height: 900 },
    reducedMotion: 'reduce',
    serviceWorkers: 'block',
  });
  const page = await context.newPage();
  const csp: string[] = [];
  page.on('console', (m) => {
    if (/Content Security Policy/i.test(m.text())) csp.push(m.text());
  });
  // Everything asked outside the app itself.
  const sent: Sent[] = [];
  await page.route(`${OLLAMA}/**`, async (route) => {
    const url = route.request().url();
    if (ollama === 'off') return route.abort('connectionrefused');
    // A refused site: the answer has no CORS header, so it can't be read.
    if (ollama === 'blocked') return route.fulfill({ status: 403, body: '' });
    sent.push({ url, body: route.request().postData() ?? '' });
    if (url.endsWith('/api/tags')) {
      return route.fulfill({
        headers: CORS,
        json: {
          models: [
            { name: 'qwen2.5:7b', details: { parameter_size: '7.6B' } },
            { name: 'qwen2.5-coder:7b', details: { parameter_size: '7.6B' } },
          ],
        },
      });
    }
    if (url.endsWith('/api/chat')) {
      const answer = [
        'The **main idea**: ',
        'it is quick.\n\n```python\n',
        'from collections import deque\n```',
      ];
      return route.fulfill({
        headers: CORS,
        contentType: 'application/x-ndjson',
        body: [
          ...answer.map((content) => JSON.stringify({ message: { content } })),
          '{"done":true}',
        ].join('\n'),
      });
    }
    return route.fulfill({ headers: CORS, json: {} });
  });
  await page.route('**/v1/chat', (route) => {
    sent.push({
      url: route.request().url(),
      body: route.request().postData() ?? '',
    });
    return route.fulfill({
      headers: CORS,
      json: {
        v: 1,
        ok: true,
        provider: 'Groq (openai/gpt-oss-120b)',
        message: { content: 'An answer from online.', toolCalls: [] },
      },
    });
  });
  const online = () => sent.filter((s) => !s.url.startsWith(OLLAMA));
  return { context, page, csp, sent, online };
}

async function axe(page: Page, label: string): Promise<void> {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(
    results.violations.map(
      (v) =>
        `${label}: ${v.id}: ${v.help} @ ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`,
    ),
  ).toEqual([]);
}

async function openBook(page: Page) {
  await page.goto('/read/fluent');
  await page.locator('st-read input[type=file]').setInputFiles(PDF);
  await expect(
    page.getByRole('group', { name: 'Page 1', exact: true }),
  ).toContainText('Study Track test page 1');
}

const panel = (page: Page) => page.locator('st-tutor');
const ask = (page: Page, name: string) =>
  panel(page).getByRole('button', { name, exact: true });

test.describe('Study Track, Explain', () => {
  test('explains selected text on this device, and keeps an answer as its note', async ({
    browser,
  }) => {
    const { context, page, csp, sent, online } = await device(browser);
    await openBook(page);
    await page
      .getByRole('group', { name: 'Page 1', exact: true })
      .locator('.text-layer span', {
        hasText: 'Chapter 1: a sentence you can select.',
      })
      .selectText();
    await page
      .getByRole('toolbar', { name: 'Selected text' })
      .getByRole('button', { name: 'Explain' })
      .click();
    await expect(panel(page).locator('.quote')).toHaveText(
      'Chapter 1: a sentence you can select.',
    );

    await ask(page, 'Simplify').click();
    const answer = panel(page).locator('.answer');
    await expect(answer).toContainText('The main idea: it is quick.');
    await expect(answer.locator('pre')).toHaveText(
      'from collections import deque',
    );
    await expect(answer).toContainText('Ollama (qwen2.5:7b)');
    await axe(page, 'explain, answered');

    // A follow-up carries the conversation, and the passage once.
    const box = panel(page).getByRole('textbox', {
      name: 'Ask about the passage',
    });
    await box.fill('Why is it quick?');
    await box.press('Enter');
    await expect(answer).toHaveCount(2);
    const chats = sent.filter((s) => s.url.endsWith('/api/chat'));
    const { messages } = JSON.parse(chats[1].body);
    expect(messages.map((m: { role: string }) => m.role)).toEqual([
      'system',
      'user',
      'assistant',
      'user',
    ]);
    expect(messages[0].content).toContain('a sentence you can select');

    // The conversation is still there after reading on.
    await page.getByRole('button', { name: 'Close', exact: true }).click();
    await expect(panel(page)).toHaveCount(0);
    await page.getByRole('button', { name: 'Explain', exact: true }).click();
    await expect(answer).toHaveCount(2);

    await answer.first().getByRole('button', { name: 'Save as note' }).click();
    await page.locator('st-read .menu > summary').click();
    await page.getByRole('button', { name: /^Notes and bookmarks/ }).click();
    await expect(
      page.getByRole('textbox', { name: 'Note on the highlight on p. 1' }),
    ).toHaveValue(/The \*\*main idea\*\*/);

    expect(online()).toEqual([]);
    expect(csp).toEqual([]);
    await context.close();
  });

  test('goes online only when asked to, with the passage and nothing else', async ({
    browser,
  }) => {
    const { context, page, csp, online } = await device(browser, {
      width: 390,
      ollama: 'off',
    });
    await openBook(page);
    await page.getByRole('button', { name: 'Explain', exact: true }).click();
    await ask(page, 'This section').click();
    await expect(panel(page).locator('.passage')).toContainText(
      'Chapter 1, pp. 1–2',
    );
    await expect(panel(page)).toContainText("can't reach Ollama");
    await expect(ask(page, 'Explain')).toBeDisabled();
    await axe(page, 'explain on a phone, no Ollama');
    expect(online()).toEqual([]);

    await panel(page).getByRole('radio', { name: 'Online' }).click();
    await expect(panel(page)).toContainText('go to an online AI service');
    await ask(page, 'Explain').click();
    await expect(panel(page).locator('.answer')).toContainText(
      'An answer from online.',
    );
    expect(online()).toHaveLength(1);
    const body = JSON.parse(online()[0].body);
    expect(body.app).toBe('studytrack');
    expect(Object.keys(body.context).sort()).toEqual([
      'cut',
      'material',
      'passage',
      'place',
      'skill',
    ]);
    // From this section's heading to the next one's, partway down page 2.
    expect(body.context.passage).toMatch(/^Chapter 1: a sentence/);
    expect(body.context.passage).not.toContain('Chapter 2');
    await axe(page, 'explain on a phone, answered');
    // Nothing runs off the side.
    expect(
      await page
        .locator('.sheet')
        .evaluate((el) => el.scrollWidth - el.clientWidth),
    ).toBeLessThanOrEqual(0);
    expect(csp).toEqual([]);
    await context.close();
  });

  test('the panel takes its own taps where it covers the page, on a tablet', async ({
    browser,
  }) => {
    const { context, page } = await device(browser, { width: 820 });
    await openBook(page);
    await page.getByRole('button', { name: 'Explain', exact: true }).click();
    await expect(ask(page, 'This section')).toBeVisible();
    // The page's invisible text used to lie over the panel's buttons.
    const under = () =>
      page.locator('.sheet').evaluate((sheet) => {
        const { left, top, right, bottom } = sheet.getBoundingClientRect();
        const found = new Set<string>();
        for (let x = left + 4; x < right - 4; x += 12) {
          for (let y = top + 4; y < bottom - 4; y += 12) {
            const hit = document.elementFromPoint(x, y);
            if (hit?.closest('.stage')) found.add(hit.textContent ?? '');
          }
        }
        return [...found];
      });
    expect(await under()).toEqual([]);
    await ask(page, 'This section').click();
    await expect(panel(page).locator('.passage')).toBeVisible();
    expect(await under()).toEqual([]);
    await axe(page, 'explain on a tablet');
    await context.close();
  });

  test('says how to let the site in when Ollama refuses it', async ({
    browser,
  }) => {
    const { context, page } = await device(browser, { ollama: 'blocked' });
    await openBook(page);
    await page.keyboard.press('e');
    await expect(panel(page).locator('.command')).toHaveText(
      'setx OLLAMA_ORIGINS "http://localhost:4316"',
    );
    await expect(ask(page, 'Check again')).toBeVisible();
    await axe(page, 'explain, refused');
    await context.close();
  });

  test('explains a pasted passage beside a link, and asks nothing until opened', async ({
    browser,
  }) => {
    const { context, page, sent } = await device(browser, { width: 390 });
    await page.goto('/study/pg-docs');
    const fold = page.getByRole('button', { name: /^Explain a passage/ });
    await expect(fold).toHaveAttribute('aria-expanded', 'false');
    expect(sent).toEqual([]);
    await fold.click();
    // This browser doesn't share what was copied: the box is there for it.
    await ask(page, 'Paste what you copied').click();
    const box = panel(page).getByRole('textbox', {
      name: 'Passage to explain',
    });
    await expect(box).toBeFocused();
    await expect(page.getByText(/paste it in the box/)).toBeVisible();
    await box.fill('A generator yields one value at a time.');
    await ask(page, 'Use this passage').click();
    await ask(page, 'Quiz me').click();
    await expect(panel(page).locator('.answer')).toHaveCount(1);
    // A pasted passage has no place in a book to keep a note on.
    await expect(ask(page, 'Save as note')).toHaveCount(0);
    await axe(page, 'explain in the Study view');
    expect(
      await page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
      ),
    ).toBeLessThanOrEqual(0);
    await context.close();
  });
});
