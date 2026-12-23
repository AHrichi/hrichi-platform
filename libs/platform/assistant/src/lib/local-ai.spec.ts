import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import * as v from 'valibot';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LocalAi } from './local-ai';

const PROFILE = {
  id: 'demo',
  version: 1,
  tools: [],
  context: v.object({ passage: v.string() }),
  system: () => 'You explain.',
};
const TAGS = {
  models: [
    { name: 'qwen2.5-coder:7b', details: { parameter_size: '7.6B' } },
    { name: 'qwen2.5:7b', details: { parameter_size: '7.6B' } },
  ],
};

/** Ollama, as far as the page can tell. */
function ollama(answer: (path: string, init: RequestInit) => Response) {
  const calls: { path: string; body: Record<string, unknown> | null }[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init: RequestInit = {}) => {
      const { origin, pathname } = new URL(url);
      expect(origin).toBe('http://127.0.0.1:11434');
      calls.push({
        path: pathname,
        body: init.body ? JSON.parse(String(init.body)) : null,
      });
      return answer(pathname, init);
    }),
  );
  return calls;
}
const refuse = (): never => {
  throw new TypeError('Failed to fetch');
};

function local(): LocalAi {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    providers: [provideZonelessChangeDetection()],
  });
  return TestBed.inject(LocalAi);
}

describe('LocalAi', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => vi.unstubAllGlobals());

  it('finds the models, best for talking first, and keeps the choice', async () => {
    ollama(() => Response.json(TAGS));
    const ai = local();
    expect(await ai.check()).toBe(true);
    expect(ai.model()).toBe('qwen2.5:7b');
    ai.choose('qwen2.5-coder:7b');
    const again = local();
    await again.check();
    expect(again.model()).toBe('qwen2.5-coder:7b');
    // Uninstalled since: back to the best one there is.
    again.models.set(['qwen2.5:7b']);
    expect(again.model()).toBe('qwen2.5:7b');
  });

  it('tells a refused site from an Ollama that is off, or has no model', async () => {
    const ai = local();
    ollama((_, init) =>
      init.mode === 'no-cors' ? new Response('Ollama is running') : refuse(),
    );
    expect(await ai.check()).toBe(false);
    expect(ai.status()).toBe('blocked');
    ollama(refuse);
    await ai.check();
    expect(ai.status()).toBe('off');
    ollama(() => Response.json({ models: [] }));
    await ai.check();
    expect(ai.status()).toBe('empty');
  });

  it('loads the model once, as the chat will ask for it', async () => {
    const calls = ollama((path) =>
      path === '/api/tags' ? Response.json(TAGS) : Response.json({}),
    );
    const ai = local();
    await ai.warmUp();
    expect(calls).toEqual([]);
    await ai.check();
    await Promise.all([ai.warmUp(), ai.warmUp()]);
    await ai.warmUp();
    expect(ai.loading()).toBe(false);
    expect(calls.filter((c) => c.path === '/api/generate')).toEqual([
      {
        path: '/api/generate',
        body: {
          model: 'qwen2.5:7b',
          keep_alive: '30m',
          options: { num_ctx: 8192 },
        },
      },
    ]);
  });

  it('answers with the app’s own prompt, and streams', async () => {
    const calls = ollama((path) =>
      path === '/api/tags'
        ? Response.json(TAGS)
        : new Response('{"message":{"content":"Because."}}\n{"done":true}\n'),
    );
    const ai = local();
    await ai.check();
    const seen: string[] = [];
    const reply = await ai.transport(PROFILE).chat(
      {
        v: 1,
        app: 'demo',
        locale: 'en',
        context: { passage: 'The GIL.' },
        messages: [{ role: 'user', content: 'Why?' }],
      },
      new AbortController().signal,
      (text) => seen.push(text),
    );
    expect(reply).toMatchObject({
      ok: true,
      provider: 'Ollama (qwen2.5:7b)',
      message: { content: 'Because.' },
    });
    expect(seen).toEqual(['Because.']);
    const [system] = calls.at(-1)?.body?.['messages'] as { content: string }[];
    expect(system.content).toContain('You explain.');
    expect(system.content).toContain('<data>{"passage":"The GIL."}</data>');
  });

  it('counts a failure as no answer, not as busy', async () => {
    ollama((path) =>
      path === '/api/tags'
        ? Response.json(TAGS)
        : new Response('', { status: 500 }),
    );
    const ai = local();
    await ai.check();
    expect(
      await ai.transport(PROFILE).chat(
        {
          v: 1,
          app: 'demo',
          locale: 'en',
          context: { passage: 'x' },
          messages: [{ role: 'user', content: 'Why?' }],
        },
        new AbortController().signal,
      ),
    ).toBeNull();
  });
});
