import type { ChatMessage } from '@ah/shared/assistant';
import {
  type ChatModel,
  cleanText,
  ModelError,
  type ModelReply,
  type ModelRequest,
} from './chat-model';

/** Where Ollama listens unless told otherwise. */
export const OLLAMA_URL = 'http://127.0.0.1:11434';

/**
 * The context a local model is loaded with, in tokens. Ollama reloads a
 * model asked for with another size, so warming up and chatting share it.
 */
export const OLLAMA_CONTEXT_TOKENS = 8192;

/** Kept in memory this long after an answer: loading it takes minutes. */
export const OLLAMA_KEEP_ALIVE = '30m';

/**
 * No word for this long means it's stuck. Generous, because the first word
 * waits for the model to load from disk.
 */
const IDLE_MS = 240_000;

/** A model as `GET /api/tags` lists it. */
export interface OllamaTag {
  readonly name: string;
  readonly capabilities?: readonly string[];
  readonly details?: { readonly parameter_size?: string };
}

/** "7.6B" → 7.6, "137M" → 0.137; unknown sizes sort last. */
function billions(tag: OllamaTag): number {
  const m = /^([\d.]+)\s*([BM])$/i.exec(tag.details?.parameter_size ?? '');
  if (!m) return 0;
  return Number(m[1]) / (m[2].toUpperCase() === 'M' ? 1000 : 1);
}

/**
 * Orders installed models for conversation: general chat models before
 * code-tuned ones, larger before smaller; embedding-only models are left
 * out.
 */
export function rankOllamaChatModels(tags: readonly OllamaTag[]): string[] {
  const usable = tags.filter((t) => {
    if (t.capabilities && !t.capabilities.includes('completion')) return false;
    return !/embed/i.test(t.name);
  });
  const coder = (t: OllamaTag) => (/coder|code/i.test(t.name) ? 1 : 0);
  return usable
    .sort(
      (a, b) =>
        coder(a) - coder(b) ||
        billions(b) - billions(a) ||
        a.name.localeCompare(b.name),
    )
    .map((t) => t.name);
}

export interface OllamaModelOptions {
  readonly model: string;
  /** `OLLAMA_URL` unless set. */
  readonly baseUrl?: string;
  readonly fetch?: typeof fetch;
  /** The answer so far, each time it grows. */
  readonly onText?: (text: string) => void;
  readonly idleMs?: number;
}

/**
 * Ollama over its own API rather than the OpenAI-compatible one, for what
 * only the first can do: set the context size (a long passage would
 * otherwise be cut without a word) and keep the model loaded. The answer
 * streams, since a laptop writes a few words a second.
 *
 * Words only: a profile with tools goes through `OpenAiCompatibleModel`.
 */
export class OllamaModel implements ChatModel {
  readonly label: string;
  readonly capability = 'read-only' as const;

  constructor(private readonly options: OllamaModelOptions) {
    this.label = `Ollama (${options.model})`;
  }

  async complete(
    request: ModelRequest,
    signal: AbortSignal,
  ): Promise<ModelReply> {
    if (request.tools.length > 0) {
      throw new ModelError(this.label, 'unavailable', 'no tools here');
    }
    const { model, onText, idleMs = IDLE_MS } = this.options;
    const fetchFn = this.options.fetch ?? ((url, init) => fetch(url, init));
    const base = (this.options.baseUrl ?? OLLAMA_URL).replace(/\/+$/, '');

    const idle = new AbortController();
    let timer = setTimeout(() => idle.abort(), idleMs);
    const alive = () => {
      clearTimeout(timer);
      timer = setTimeout(() => idle.abort(), idleMs);
    };
    try {
      const response = await fetchFn(`${base}/api/chat`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          model,
          stream: true,
          keep_alive: OLLAMA_KEEP_ALIVE,
          options: {
            temperature: 0.2,
            num_ctx: OLLAMA_CONTEXT_TOKENS,
            num_predict: request.maxTokens,
          },
          messages: [
            { role: 'system', content: request.system },
            ...request.messages.flatMap(toOllama),
          ],
        }),
        signal: AbortSignal.any([signal, idle.signal]),
      });
      if (!response.ok || !response.body) {
        throw new ModelError(
          this.label,
          'unavailable',
          `HTTP ${response.status}`,
        );
      }
      let text = '';
      for await (const line of lines(response.body)) {
        alive();
        const part = parse(line);
        if (!part) throw new ModelError(this.label, 'bad_output', 'not JSON');
        if (part.error) {
          throw new ModelError(this.label, 'unavailable', part.error);
        }
        if (part.message?.content) {
          text += part.message.content;
          const shown = cleanText(withoutOpenThought(text));
          if (shown) onText?.(shown);
        }
      }
      return { content: cleanText(withoutOpenThought(text)), toolCalls: [] };
    } catch (error) {
      if (error instanceof ModelError) throw error;
      if (idle.signal.aborted || signal.aborted) {
        throw new ModelError(this.label, 'timeout', 'no answer in time');
      }
      throw new ModelError(this.label, 'unavailable', String(error));
    } finally {
      clearTimeout(timer);
    }
  }
}

/** Reasoning still being written has no closing tag yet: hide it too. */
function withoutOpenThought(text: string): string {
  return text
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .replace(/<think>[\s\S]*$/i, '');
}

/** A turn in words; one that only called tools has nothing to say. */
function toOllama(message: ChatMessage): { role: string; content: string }[] {
  return message.role === 'tool' || !message.content
    ? []
    : [{ role: message.role, content: message.content }];
}

interface Part {
  readonly message?: { readonly content?: string };
  readonly error?: string;
}

function parse(line: string): Part | null {
  try {
    const value = JSON.parse(line) as unknown;
    return typeof value === 'object' && value !== null ? value : null;
  } catch {
    return null;
  }
}

/** A streamed body's lines, however the network cut it up. */
async function* lines(
  body: ReadableStream<Uint8Array>,
): AsyncGenerator<string> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let rest = '';
  try {
    for (;;) {
      const { done, value } = await reader.read();
      rest += done ? decoder.decode() : decoder.decode(value, { stream: true });
      const parts = rest.split('\n');
      rest = done ? '' : (parts.pop() ?? '');
      for (const part of parts) if (part.trim()) yield part;
      if (done) return;
    }
  } finally {
    // Left early (an error, Stop): let the connection go.
    await reader.cancel().catch(() => undefined);
  }
}
