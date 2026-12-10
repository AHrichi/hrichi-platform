import { inject, Injectable } from '@angular/core';
import {
  type AdviceContext,
  GABES_BUILD,
  readSuggestions,
  type Suggestion,
} from '@ah/products/gabes/domain';
import type { ChatRequest, ChatResponse } from '@ah/shared/assistant';
import { SiteConfigService } from '@ah/shared/site-config';

export type AdviceResult =
  | { readonly ok: true; readonly suggestions: readonly Suggestion[] }
  | {
      readonly ok: false;
      readonly reason: 'off' | 'offline' | 'busy' | 'failed';
    };

/**
 * Asks the assistant Worker (ADR-0031) which fixes fit a problem, from the
 * fixed list in the `gabes-build` profile. It sends the problem's numbers
 * and codes only. Whatever comes back is read against that list.
 */
@Injectable({ providedIn: 'root' })
export class BuildAdvisor {
  private readonly config = inject(SiteConfigService);

  async suggest(
    context: AdviceContext,
    locale: 'ar' | 'fr' | 'en',
  ): Promise<AdviceResult> {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      return { ok: false, reason: 'offline' };
    }
    let base: string | null = null;
    try {
      base = (await this.config.load()).assistantUrl;
    } catch {
      base = null;
    }
    if (!base) return { ok: false, reason: 'off' };
    const request: ChatRequest = {
      v: 1,
      app: GABES_BUILD.id,
      locale,
      context,
      messages: [{ role: 'user', content: 'Suggest options.' }],
    };
    try {
      const response = await fetch(`${base.replace(/\/+$/, '')}/v1/chat`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(request),
      });
      const answer = (await response.json()) as ChatResponse;
      if (!answer.ok) {
        return {
          ok: false,
          reason:
            answer.code === 'BUSY' || answer.code === 'RATE_LIMITED'
              ? 'busy'
              : 'failed',
        };
      }
      const suggestions = readSuggestions(
        answer.message.content ?? '',
        context,
      );
      return suggestions.length > 0
        ? { ok: true, suggestions }
        : { ok: false, reason: 'failed' };
    } catch {
      return { ok: false, reason: 'offline' };
    }
  }
}
