import {
  DestroyRef,
  DOCUMENT,
  inject,
  Injectable,
  signal,
} from '@angular/core';

/** Utterances are cut at sentences, this long at most: long ones stall. */
const CHUNK = 220;

/** A page's words in pieces the speech engine reads reliably. */
export function speechChunks(text: string, size = CHUNK): string[] {
  const sentences = text
    .replace(/\s+/g, ' ')
    .trim()
    .split(/(?<=[.!?;:])\s+/);
  const out: string[] = [];
  let current = '';
  for (const sentence of sentences) {
    if (!sentence) continue;
    if ((current + ' ' + sentence).trim().length <= size) {
      current = (current + ' ' + sentence).trim();
      continue;
    }
    if (current) out.push(current);
    // A sentence longer than a chunk is cut at spaces.
    let rest = sentence;
    while (rest.length > size) {
      const cut = rest.lastIndexOf(' ', size);
      const at = cut > size / 2 ? cut : size;
      out.push(rest.slice(0, at).trim());
      rest = rest.slice(at).trim();
    }
    current = rest;
  }
  if (current) out.push(current);
  return out;
}

/**
 * Reads the book aloud with the browser's own voices (ADR-0036), page by
 * page from where you are, turning the pages as it goes. Nothing is sent
 * anywhere by Study Track; the browser may use an online voice.
 */
@Injectable()
export class ReaderSpeech {
  private readonly synth =
    inject(DOCUMENT).defaultView?.speechSynthesis ?? null;
  readonly supported = !!this.synth;
  readonly speaking = signal(false);
  readonly rate = signal(1);
  private run = 0;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.stop());
  }

  /**
   * Reads from `page` to `last`, asking `words` for each page's text and
   * telling `turned` when it moves on.
   */
  async start(
    page: number,
    last: number,
    words: (n: number) => Promise<string>,
    turned: (n: number) => void,
  ): Promise<void> {
    const synth = this.synth;
    if (!synth) return;
    this.stop();
    const run = ++this.run;
    this.speaking.set(true);
    try {
      for (let n = page; n <= last; n++) {
        if (n !== page) turned(n);
        const chunks = speechChunks(await words(n));
        for (const chunk of chunks) {
          if (run !== this.run) return;
          await this.say(synth, chunk);
        }
        if (run !== this.run) return;
      }
    } catch {
      // The voice failed; reading stops.
    } finally {
      if (run === this.run) this.speaking.set(false);
    }
  }

  stop(): void {
    this.run++;
    this.speaking.set(false);
    this.synth?.cancel();
  }

  private say(synth: SpeechSynthesis, text: string): Promise<void> {
    return new Promise((resolve, reject) => {
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = this.rate();
      utterance.onend = () => resolve();
      utterance.onerror = (e) =>
        e.error === 'interrupted' || e.error === 'canceled'
          ? resolve()
          : reject(new Error(e.error));
      synth.speak(utterance);
    });
  }
}
