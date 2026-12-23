import { computed, inject, Injectable, signal, DOCUMENT } from '@angular/core';
import {
  type AssistantProfile,
  type ChatRequest,
  compileProfile,
} from '@ah/shared/assistant';
import {
  ChatLadder,
  handleChat,
  OLLAMA_CONTEXT_TOKENS,
  OLLAMA_KEEP_ALIVE,
  OLLAMA_URL,
  OllamaModel,
  type OllamaTag,
  rankOllamaChatModels,
} from '@ah/shared/assistant-engine';
import type { AssistantTransport } from './assistant-transport';

/**
 * Whether this device's own AI can answer:
 * - `ready`: Ollama is running, with a chat model.
 * - `blocked`: it runs, but doesn't take requests from this site
 *   (`OLLAMA_ORIGINS`).
 * - `empty`: it runs, without a chat model.
 * - `asking`: the browser may be asking the reader whether this site can
 *   reach programs on this device (Chrome's local network access).
 * - `denied`: the browser doesn't let it.
 * - `off`: nothing answers.
 */
export type LocalAiStatus =
  | 'unknown'
  | 'checking'
  | 'asking'
  | 'ready'
  | 'blocked'
  | 'empty'
  | 'denied'
  | 'off';

const MODEL_KEY = 'ah.local-ai.model';
const CHECK_MS = 5_000;
/** Time to read the browser's question and answer it. */
const ASK_MS = 60_000;
/** The permission's name now, then the one Chrome gave it first. */
const PERMISSIONS = ['loopback-network', 'local-network-access'];
/** A long answer from a slow laptop, model loading included. */
const ANSWER_MS = 15 * 60_000;

/**
 * The AI on the reader's own computer, through Ollama (ADR-0053). The page
 * talks to it directly, so what is asked never leaves the machine. It runs
 * the same `handleChat` as the assistant's Worker, with the app's own
 * profile: one prompt, one set of checks, wherever the model is.
 *
 * Ollama answers `localhost` pages by default; any other site has to be
 * listed in its `OLLAMA_ORIGINS`.
 */
@Injectable({ providedIn: 'root' })
export class LocalAi {
  private readonly view = inject(DOCUMENT).defaultView;

  readonly status = signal<LocalAiStatus>('unknown');
  /** Installed chat models, the best for conversation first. */
  readonly models = signal<readonly string[]>([]);
  private readonly choice = signal(this.read());
  /** The model that answers: the reader's choice while it's installed. */
  readonly model = computed(() => {
    const models = this.models();
    const choice = this.choice();
    return choice && models.includes(choice) ? choice : (models[0] ?? null);
  });
  readonly ready = computed(() => this.status() === 'ready');
  /** The model is being read into memory: a minute or two the first time. */
  readonly loading = signal(false);
  private loaded: string | null = null;
  private checks = 0;

  choose(model: string): void {
    this.choice.set(model);
    try {
      this.view?.localStorage.setItem(MODEL_KEY, model);
    } catch {
      // Storage refused: the choice lasts as long as the page.
    }
  }

  /** Looks for Ollama on this device; true when it can answer. */
  async check(): Promise<boolean> {
    const check = ++this.checks;
    this.status.set('checking');
    const asks = (await this.permission()) === 'prompt';
    if (check !== this.checks) return this.ready();
    if (asks) this.status.set('asking');
    const { status, models } = await this.look(asks ? ASK_MS : CHECK_MS);
    if (check !== this.checks) return this.ready();
    this.models.set(models);
    this.status.set(status);
    return status === 'ready';
  }

  /** The browser's say on reaching this device; null where it has none. */
  private async permission(): Promise<PermissionState | null> {
    for (const name of PERMISSIONS) {
      try {
        const found = await this.view?.navigator.permissions?.query({
          name: name as PermissionName,
        });
        if (found) return found.state;
      } catch {
        // Not a permission this browser knows.
      }
    }
    return null;
  }

  private async look(waitMs: number): Promise<{
    status: LocalAiStatus;
    models: readonly string[];
  }> {
    try {
      const response = await fetch(`${OLLAMA_URL}/api/tags`, {
        signal: AbortSignal.timeout(waitMs),
      });
      if (!response.ok) return { status: 'blocked', models: [] };
      const body = (await response.json()) as { models?: OllamaTag[] };
      const models = rankOllamaChatModels(body.models ?? []);
      return { status: models.length ? 'ready' : 'empty', models };
    } catch {
      if ((await this.permission()) === 'denied') {
        return { status: 'denied', models: [] };
      }
      // A refused origin and a server that's off fail the same way. A
      // request that doesn't ask to read the answer tells them apart.
      try {
        await fetch(`${OLLAMA_URL}/`, {
          mode: 'no-cors',
          signal: AbortSignal.timeout(CHECK_MS),
        });
        return { status: 'blocked', models: [] };
      } catch {
        return { status: 'off', models: [] };
      }
    }
  }

  /**
   * Reads the model into memory ahead of the first question, so the wait
   * happens while the reader is still choosing what to ask.
   */
  async warmUp(): Promise<void> {
    const model = this.model();
    if (!this.ready() || !model || this.loading() || this.loaded === model) {
      return;
    }
    this.loading.set(true);
    try {
      const response = await fetch(`${OLLAMA_URL}/api/generate`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          model,
          keep_alive: OLLAMA_KEEP_ALIVE,
          options: { num_ctx: OLLAMA_CONTEXT_TOKENS },
        }),
      });
      if (response.ok) this.loaded = model;
    } catch {
      // The question itself will say what's wrong.
    } finally {
      this.loading.set(false);
    }
  }

  /** Answers an app's chat from this device. Profiles with tools can't. */
  transport(profile: AssistantProfile): AssistantTransport {
    const profiles = new Map([[profile.id, compileProfile(profile)]]);
    return {
      chat: async (request: ChatRequest, signal, onText) => {
        const model = this.model();
        if (!model) return null;
        const { body } = await handleChat(request, {
          profiles,
          ladder: new ChatLadder(
            [new OllamaModel({ model, onText })],
            ANSWER_MS,
          ),
          signal,
        });
        // One model is one rung: "busy, try later" would be wrong here.
        return !body.ok && body.code === 'BUSY' ? null : body;
      },
    };
  }

  private read(): string | null {
    try {
      return this.view?.localStorage.getItem(MODEL_KEY) ?? null;
    } catch {
      return null;
    }
  }
}
