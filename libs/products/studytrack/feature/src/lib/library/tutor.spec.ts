import { Component, inject, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AssistantService, LocalAi } from '@ah/platform/assistant';
import { SiteConfigService } from '@ah/shared/site-config';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { StudyStore } from '../state/study-store';
import { provideTutor, Tutor, TUTOR_KEY } from './tutor';
import { type PassageSource, TutorPanel } from './tutor-panel';

const WORKER = 'https://assistant.test';

@Component({
  selector: 'st-test-host',
  imports: [TutorPanel],
  providers: [provideTutor()],
  template: `<st-tutor
    [sources]="sources()"
    (pick)="picked.push($event)"
    (save)="saved.push($event)"
  />`,
})
class Host {
  readonly tutor = inject(Tutor);
  readonly chat = inject(AssistantService);
  readonly sources = signal<readonly PassageSource[]>([
    { id: 'page', label: 'This page (p. 3)' },
  ]);
  readonly picked: string[] = [];
  readonly saved: string[] = [];
}

/** Ollama and the Worker, answering; every address asked is kept. */
function network(
  ollama: 'on' | 'off' = 'on',
  chat?: (signal: AbortSignal | null | undefined) => Response,
) {
  const calls: { url: string; body: Record<string, unknown> | null }[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init: RequestInit = {}) => {
      calls.push({
        url,
        body: init.body ? JSON.parse(String(init.body)) : null,
      });
      if (url === `${WORKER}/v1/chat`) {
        return Response.json({
          v: 1,
          ok: true,
          provider: 'Groq (gpt)',
          message: { content: 'From the web.', toolCalls: [] },
        });
      }
      if (ollama === 'off') throw new TypeError('Failed to fetch');
      if (chat && url.endsWith('/api/chat')) return chat(init.signal);
      if (url.endsWith('/api/tags')) {
        return Response.json({ models: [{ name: 'qwen2.5:7b' }] });
      }
      return new Response(
        '{"message":{"content":"Locally."}}\n{"done":true}\n',
      );
    }),
  );
  return calls;
}

async function render() {
  TestBed.configureTestingModule({
    providers: [
      {
        provide: SiteConfigService,
        useValue: { load: async () => ({ assistantUrl: WORKER }) },
      },
    ],
  });
  const fixture = TestBed.createComponent(Host);
  await fixture.whenStable();
  const root = fixture.nativeElement as HTMLElement;
  const button = (name: string) =>
    [...root.querySelectorAll('button')].find(
      (b) => b.textContent?.trim() === name,
    ) as HTMLButtonElement;
  const settle = async () => {
    await vi.waitFor(() =>
      expect(fixture.componentInstance.chat.busy()).toBe(false),
    );
    await fixture.whenStable();
  };
  return { fixture, host: fixture.componentInstance, root, button, settle };
}

describe('Explain', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('asks this device’s AI about the passage, and only that', async () => {
    const calls = network();
    const { host, root, button, settle, fixture } = await render();
    await vi.waitFor(() =>
      expect(TestBed.inject(LocalAi).status()).toBe('ready'),
    );
    await fixture.whenStable();
    // Nothing to ask about yet.
    expect(button('Simplify').disabled).toBe(true);
    button('This page (p. 3)').click();
    expect(host.picked).toEqual(['page']);
    host.tutor.material.set({ title: 'Fluent Python', skill: '#1 Python' });
    host.tutor.take('A deque is fast at both ends.', 'p. 3');
    await fixture.whenStable();
    button('Simplify').click();
    await settle();
    expect(root.querySelector('.answer')?.textContent).toContain('Locally.');
    const chat = calls.find((c) => c.url.endsWith('/api/chat'));
    const [system, question] = chat?.body?.['messages'] as {
      content: string;
    }[];
    expect(system.content).toContain('A deque is fast at both ends.');
    expect(system.content).toContain('"material":"Fluent Python"');
    expect(question.content).toContain('simpler words');
    expect(calls.every((c) => c.url.startsWith('http://127.0.0.1:11434'))).toBe(
      true,
    );
  });

  it('shows the answer while it is written, and keeps it when stopped', async () => {
    const parts: string[] = [];
    // A body read piece by piece, as jsdom has no streams of its own.
    network('on', (signal) => {
      const read = async (): Promise<{ done: boolean; value?: Uint8Array }> => {
        while (!parts.length) {
          if (signal?.aborted) throw new Error('aborted');
          await new Promise((resolve) => setTimeout(resolve, 1));
        }
        const message = { content: parts.shift() };
        const line = `${JSON.stringify({ message })}\n`;
        return { done: false, value: new TextEncoder().encode(line) };
      };
      const reader = { read, cancel: async () => undefined };
      return { ok: true, body: { getReader: () => reader } } as never;
    });
    const { host, root, button, settle, fixture } = await render();
    await vi.waitFor(() =>
      expect(TestBed.inject(LocalAi).status()).toBe('ready'),
    );
    host.tutor.take('A passage.', 'p. 3');
    await fixture.whenStable();
    button('Explain').click();
    await fixture.whenStable();
    expect(root.querySelector('.writing')).not.toBeNull();
    parts.push('It is ', 'quick');
    await vi.waitFor(() => expect(host.chat.draft()).toBe('It is quick'));
    await fixture.whenStable();
    expect(root.querySelector('.writing')?.textContent).toContain(
      'It is quick',
    );
    // Not in the log yet: a screen reader would read out every word twice.
    expect(root.querySelector('.log')?.textContent).not.toContain('quick');

    host.chat.stop();
    await settle();
    expect(root.querySelector('.writing')).toBeNull();
    expect(root.querySelector('.answer')?.textContent).toContain('It is quick');
  });

  it('never goes online by itself, even when nothing answers here', async () => {
    const calls = network('off');
    const { host, root, button, settle, fixture } = await render();
    host.tutor.take('A passage.', 'p. 3');
    await vi.waitFor(() =>
      expect(TestBed.inject(LocalAi).status()).toBe('off'),
    );
    await fixture.whenStable();
    expect(root.textContent).toContain("This page can't reach Ollama");
    expect(button('Explain').disabled).toBe(true);
    expect(calls.some((c) => c.url.startsWith(WORKER))).toBe(false);

    // Chosen, it does; and the choice is kept.
    host.tutor.setPlace('online');
    await fixture.whenStable();
    expect(root.textContent).toContain('go to an online AI service');
    button('Explain').click();
    await settle();
    expect(root.querySelector('.answer')?.textContent).toContain(
      'From the web.',
    );
    expect(localStorage.getItem(TUTOR_KEY)).toBe('online');
    const sent = calls.find((c) => c.url === `${WORKER}/v1/chat`)?.body;
    expect(sent).toMatchObject({
      app: 'studytrack',
      context: { passage: 'A passage.', place: 'p. 3', cut: false },
    });
  });

  it('starts again with a new passage, and offers a note only for selected text', async () => {
    network();
    const { host, root, button, settle, fixture } = await render();
    await vi.waitFor(() =>
      expect(TestBed.inject(LocalAi).status()).toBe('ready'),
    );
    host.tutor.take('Selected.', 'p. 3', {
      page: 3,
      rects: [[0, 0, 10, 10]],
      text: 'Selected.',
    });
    await fixture.whenStable();
    button('Explain').click();
    await settle();
    button('Save as note').click();
    expect(host.saved).toEqual(['Locally.']);

    host.tutor.take('The page.', 'p. 3');
    await fixture.whenStable();
    expect(root.querySelector('.answer')).toBeNull();
    button('Explain').click();
    await settle();
    expect(button('Save as note')).toBeUndefined();
    expect(button('Copy answer')).toBeTruthy();
  });

  describe('beside a site the app can’t read', () => {
    /** The browser's clipboard, which answers or refuses. */
    const clipboard = (readText: () => Promise<string>) =>
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: { readText },
      });
    /** The panel with nothing to offer, and its one-press button. */
    const open = async () => {
      const calls = network();
      const view = await render();
      view.host.sources.set([]);
      await view.settle();
      const paste = async () => {
        view.button('Paste what you copied').click();
        // The clipboard answers in its own time.
        await new Promise((resolve) => setTimeout(resolve));
        await view.settle();
      };
      return { ...view, calls, paste };
    };
    const said = () => TestBed.inject(StudyStore).toast()?.text;

    afterEach(() => Reflect.deleteProperty(navigator, 'clipboard'));

    it('takes what was copied, in one press, and asks nothing yet', async () => {
      clipboard(async () => ' A component is a function. ');
      const { host, root, calls, paste } = await open();
      expect(root.querySelector('details')?.open).toBe(false);
      await paste();
      expect(host.tutor.passage()).toMatchObject({
        text: 'A component is a function.',
        from: 'What you copied',
      });
      expect(calls.filter((c) => c.url.endsWith('/chat'))).toEqual([]);
    });

    it('says when nothing was copied', async () => {
      clipboard(async () => '  ');
      const { host, paste } = await open();
      await paste();
      expect(host.tutor.passage()).toBeNull();
      expect(said()).toMatch(/Nothing copied yet/);
    });

    it('opens the box when the browser says no', async () => {
      clipboard(async () => {
        throw new DOMException('denied', 'NotAllowedError');
      });
      const { root, paste } = await open();
      document.body.append(root);
      await paste();
      expect(root.querySelector('details')?.open).toBe(true);
      expect(document.activeElement).toBe(root.querySelector('textarea'));
      expect(said()).toMatch(/paste it in the box/);
    });

    it('has the box open where a browser can’t share it', async () => {
      const { root, button } = await open();
      expect(root.querySelector('details')?.open).toBe(true);
      expect(button('Paste what you copied')).toBeUndefined();
    });
  });

  it('takes a pasted passage', async () => {
    network();
    const { host, root, fixture } = await render();
    const area = root.querySelector('.paste textarea') as HTMLTextAreaElement;
    area.value = 'From the docs.';
    area.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    root.querySelector('form')?.dispatchEvent(new Event('submit'));
    await fixture.whenStable();
    expect(host.tutor.passage()).toMatchObject({
      text: 'From the docs.',
      from: 'Pasted text',
      mark: null,
    });
    expect(root.querySelector('.quote')?.textContent).toContain(
      'From the docs.',
    );
  });
});
