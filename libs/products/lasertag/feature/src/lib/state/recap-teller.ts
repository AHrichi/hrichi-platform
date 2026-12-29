import { Injectable, inject } from '@angular/core';
import { BARQ_RECAP, type RecapFacts } from '@ah/products/lasertag/domain';
import type { ChatRequest, ChatResponse } from '@ah/shared/assistant';
import type { AppLang } from '../i18n/barq-i18n';
import { SiteConfigService } from '@ah/shared/site-config';
import { BarqSession } from './barq-session';

export type TellResult =
  | { readonly ok: true; readonly text: string }
  | { readonly ok: false; readonly reason: 'off' | 'busy' | 'failed' };

/**
 * Asks the assistant Worker (ADR-0031) to tell a recap like a commentator.
 * It sends the facts only: no names, no ids, nothing about other players.
 */
@Injectable({ providedIn: 'root' })
export class RecapTeller {
  private readonly config = inject(SiteConfigService);
  private readonly session = inject(BarqSession);

  async available(): Promise<boolean> {
    // The demo sends nothing anywhere, so it has no commentator.
    if (this.session.demo()) return false;
    // Absent and null both mean off.
    return Boolean((await this.config.load()).assistantUrl);
  }

  async tell(facts: RecapFacts, locale: AppLang): Promise<TellResult> {
    const base = (await this.config.load()).assistantUrl;
    if (!base) return { ok: false, reason: 'off' };
    const request: ChatRequest = {
      v: 1,
      app: BARQ_RECAP.id,
      locale,
      context: facts,
      messages: [{ role: 'user', content: 'Tell me my recap.' }],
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
      const text = answer.message.content?.trim();
      return text ? { ok: true, text } : { ok: false, reason: 'failed' };
    } catch {
      return { ok: false, reason: 'failed' };
    }
  }
}
