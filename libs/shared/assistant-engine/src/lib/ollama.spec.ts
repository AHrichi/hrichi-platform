import { compileProfile } from '@ah/shared/assistant';
import * as v from 'valibot';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { handleChat } from './handle-chat';
import { ChatLadder } from './ladder';
import { OllamaModel, rankOllamaChatModels } from './ollama';

const REQUEST = {
  system: 'sys',
  messages: [{ role: 'user' as const, content: 'hi' }],
  tools: [],
  maxTokens: 100,
};

/** A body that arrives in these pieces, whatever the lines are. */
function streamed(...pieces: string[]): Response {
  const bytes = new TextEncoder();
  return new Response(
    new ReadableStream({
      start(controller) {
        for (const piece of pieces) controller.enqueue(bytes.encode(piece));
        controller.close();
      },
    }),
  );
}
const said = (content: string) =>
  `${JSON.stringify({ message: { role: 'assistant', content } })}\n`;
const never = () => new AbortController().signal;

afterEach(() => vi.useRealTimers());

describe('rankOllamaChatModels', () => {
  it('puts general chat models first, larger first, without embeddings', () => {
    expect(
      rankOllamaChatModels([
        { name: 'qwen2.5-coder:7b', details: { parameter_size: '7.6B' } },
        { name: 'nomic-embed-text', details: { parameter_size: '137M' } },
        { name: 'small:1b', details: { parameter_size: '1B' } },
        { name: 'qwen2.5:7b', details: { parameter_size: '7.6B' } },
        { name: 'vectors', capabilities: ['embedding'] },
      ]),
    ).toEqual(['qwen2.5:7b', 'small:1b', 'qwen2.5-coder:7b']);
  });
});

describe('OllamaModel', () => {
  it('streams the answer, and sets the context size and the time in memory', async () => {
    const whole = said('Un ') + said('café') + '{"done":true}\n';
    const bodies: Record<string, unknown>[] = [];
    const seen: string[] = [];
    const model = new OllamaModel({
      model: 'qwen2.5:7b',
      onText: (text) => seen.push(text),
      fetch: async (url, init) => {
        expect(String(url)).toBe('http://127.0.0.1:11434/api/chat');
        bodies.push(JSON.parse(String(init?.body)));
        // Cut in the middle of a line.
        return streamed(
          whole.slice(0, 20),
          whole.slice(20, 75),
          whole.slice(75),
        );
      },
    });
    expect(await model.complete(REQUEST, never())).toEqual({
      content: 'Un café',
      toolCalls: [],
    });
    expect(seen).toEqual(['Un', 'Un café']);
    expect(bodies[0]).toMatchObject({
      model: 'qwen2.5:7b',
      stream: true,
      keep_alive: '30m',
      options: { num_ctx: 8192, num_predict: 100 },
      messages: [
        { role: 'system', content: 'sys' },
        { role: 'user', content: 'hi' },
      ],
    });
  });

  it('never shows reasoning, even while it is being written', async () => {
    const seen: string[] = [];
    const model = new OllamaModel({
      model: 'm',
      onText: (text) => seen.push(text),
      fetch: async () =>
        streamed(said('<think>hmm'), said(' so</think>'), said('Yes.')),
    });
    const reply = await model.complete(REQUEST, never());
    expect(reply.content).toBe('Yes.');
    expect(seen).toEqual(['Yes.']);
  });

  it('says what went wrong: refused, an error mid-answer, tools, silence', async () => {
    const failing = (response: Response) =>
      new OllamaModel({ model: 'm', fetch: async () => response }).complete(
        REQUEST,
        never(),
      );
    await expect(
      failing(new Response('', { status: 404 })),
    ).rejects.toMatchObject({ kind: 'unavailable', detail: 'HTTP 404' });
    await expect(
      failing(streamed(said('Half'), '{"error":"out of memory"}\n')),
    ).rejects.toMatchObject({ kind: 'unavailable', detail: 'out of memory' });
    await expect(
      new OllamaModel({ model: 'm', fetch: async () => streamed() }).complete(
        {
          ...REQUEST,
          tools: [{ name: 't', description: '', parameters: {} }] as never,
        },
        never(),
      ),
    ).rejects.toMatchObject({ kind: 'unavailable' });

    const silent = new OllamaModel({
      model: 'm',
      idleMs: 20,
      fetch: (_, init) =>
        new Promise((_resolve, reject) =>
          init?.signal?.addEventListener('abort', () =>
            reject(new Error('aborted')),
          ),
        ),
    });
    await expect(silent.complete(REQUEST, never())).rejects.toMatchObject({
      kind: 'timeout',
    });
  });
});

describe('a profile with its own limits', () => {
  const profile = (limits?: {
    contextBytes: number;
    maxOutputTokens: number;
  }) =>
    compileProfile({
      id: 'demo',
      version: 1,
      tools: [],
      context: v.object({ passage: v.string() }),
      system: () => 'sys',
      ...(limits ? { limits } : {}),
    });
  const body = {
    v: 1,
    app: 'demo',
    locale: 'en',
    context: { passage: 'x'.repeat(6_000) },
    messages: [{ role: 'user', content: 'hi' }],
  };

  it('takes a longer state and answer than the default', async () => {
    const asked: number[] = [];
    const ladder = new ChatLadder([
      {
        label: 'fake',
        capability: 'tools',
        complete: async (request) => {
          asked.push(request.maxTokens);
          return { content: 'ok', toolCalls: [] };
        },
      },
    ]);
    const run = (compiled: ReturnType<typeof profile>) =>
      handleChat(body, { profiles: new Map([['demo', compiled]]), ladder });
    expect((await run(profile())).status).toBe(413);
    expect(
      (await run(profile({ contextBytes: 8_000, maxOutputTokens: 1_200 })))
        .status,
    ).toBe(200);
    expect(asked).toEqual([1_200]);
  });

  it('stops the model when the reader does', async () => {
    const stop = new AbortController();
    const tried: string[] = [];
    const waiting = (label: string) => ({
      label,
      capability: 'tools' as const,
      complete: (_: unknown, signal: AbortSignal) => {
        tried.push(label);
        stop.abort();
        return Promise.reject(new Error(String(signal.aborted)));
      },
    });
    const { status } = await handleChat(
      { ...body, context: { passage: 'x' } },
      {
        profiles: new Map([['demo', profile()]]),
        ladder: new ChatLadder([waiting('a'), waiting('b')]),
        signal: stop.signal,
      },
    );
    expect(status).toBe(503);
    expect(tried).toEqual(['a']);
  });
});
